import { NextRequest, NextResponse } from "next/server"
import { extractApiKeyFromRequest, validateApiKey } from "@/lib/auth/api-keys"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, AppError } from "@/lib/errors"
import { rateLimitByKey, checkPayloadSize } from "@/lib/rate-limit"
import { db } from "@/lib/db"
import { codingSessions } from "@/lib/db/schema"
import { eq, and, gte, lt, sql } from "drizzle-orm"
import { redis } from "@/lib/upstash/redis"

const WAKATIME_PATH_TODAY = "statusbar/today"

function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.round((totalSeconds % 3600) / 60)

  if (hours === 0 && minutes === 0) return "0 mins"
  if (hours === 0) return `${minutes} mins`
  if (minutes === 0) return `${hours} hrs`
  return `${hours} hrs ${minutes} mins`
}

function digital(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  return `${hours}:${String(minutes).padStart(2, "0")}`
}

function decimal(totalSeconds: number): string {
  return (totalSeconds / 3600).toFixed(2)
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ wakatime: string[] }> },
) {
  try {
    const { wakatime } = await params
    const joined = wakatime.join("/")

    if (joined !== WAKATIME_PATH_TODAY) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    // Check payload size before processing
    checkPayloadSize(req.headers.get("content-length"))

    const rawKey = extractApiKeyFromRequest(req)
    if (!rawKey) {
      throw new AuthError("Missing or invalid authorization scheme.")
    }

    const user = await validateApiKey(rawKey)
    if (!user) {
      throw new AuthError("Invalid API key.")
    }

    // Token-based rate limiting — per-key, not per-IP
    await rateLimitByKey(`apikey:${user.id}`)

    const tzOffset = parseInt(req.headers.get("x-timezone-offset") ?? "0", 10) || 0
    const now = new Date()
    const localNow = new Date(now.getTime() - tzOffset * 60000)
    const startOfDay = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate()))
    const startOfTomorrow = new Date(startOfDay)
    startOfTomorrow.setUTCDate(startOfTomorrow.getUTCDate() + 1)

    // Cache key includes only userId. Note: this cache is no longer explicitly invalidated on heartbeats since the worker migration, so we rely on the short 60s TTL.
    const cacheKey = `axiode:statusbar:today:v2:${user.id}`
    const cached = await redis.get<Array<{ category: string, totalSeconds: number }>>(cacheKey).catch(() => null)
    let categoryData = cached !== null
      ? cached
      : await (async () => {
          const results = await db
            .select({
              category: sql<string>`COALESCE(${codingSessions.category}, 'coding')`,
              totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`
            })
            .from(codingSessions)
            .where(and(
              eq(codingSessions.userId, user.id),
              eq(codingSessions.source, "ide"),
              gte(codingSessions.startedAt, startOfDay),
              lt(codingSessions.startedAt, startOfTomorrow),
            ))
            .groupBy(sql`COALESCE(${codingSessions.category}, 'coding')`)
          
          const val = results.map(r => ({
            category: r.category,
            totalSeconds: Number(r.totalSeconds)
          }))
          
          // Cache for 60s
          await redis.set(cacheKey, val, { ex: 60 }).catch(() => null)
          return val
        })()

    const totalSeconds = categoryData.reduce((acc, curr) => acc + curr.totalSeconds, 0)

    const text = formatDuration(totalSeconds)
    const dig = digital(totalSeconds)
    const dec = decimal(totalSeconds)

    const categories = categoryData.map(c => ({
      name: c.category,
      text: formatDuration(c.totalSeconds),
      total_seconds: c.totalSeconds,
      digital: digital(c.totalSeconds),
      decimal: decimal(c.totalSeconds),
    }))

    if (categories.length === 0) {
      categories.push({
        name: "coding",
        text,
        total_seconds: totalSeconds,
        digital: dig,
        decimal: dec,
      })
    }

    return NextResponse.json({
      data: {
        id: crypto.randomUUID(),
        user_id: user.id,
        range: "today",
        is_including_today: true,
        total_seconds: totalSeconds,
        human_readable_total: text,
        human_readable_daily_average: text,
        has_team_features: false,
        is_already_upgraded: false,
        is_upgrade_pending: false,
        grand_total: {
          text,
          digital: dig,
          decimal: dec,
          total_seconds: totalSeconds,
          hours: Math.floor(totalSeconds / 3600),
          minutes: Math.round((totalSeconds % 3600) / 60),
        },
        categories,
      },
    })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}

