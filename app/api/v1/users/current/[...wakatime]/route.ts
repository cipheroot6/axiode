import { NextRequest, NextResponse } from "next/server"
import { extractApiKeyFromRequest, validateApiKey } from "@/lib/auth/api-keys"
import { normalizeHeartbeat, processHeartbeat } from "@/lib/services/heartbeat"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, ValidationError, AppError } from "@/lib/errors"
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

    const apiKey = await validateApiKey(rawKey)
    if (!apiKey) {
      throw new AuthError("Invalid API key.")
    }

    // Token-based rate limiting — per-key, not per-IP
    await rateLimitByKey(`apikey:${apiKey.keyHash}`)

    const tzOffset = parseInt(req.headers.get("x-timezone-offset") ?? "0", 10) || 0
    const now = new Date()
    const localNow = new Date(now.getTime() - tzOffset * 60000)
    const startOfDay = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate()))
    const startOfTomorrow = new Date(startOfDay)
    startOfTomorrow.setUTCDate(startOfTomorrow.getUTCDate() + 1)

    // Cache key includes userId + day + tzOffset so different timezones get their own cache
    const cacheKey = `axiode:statusbar:today:${apiKey.userId}:${startOfDay.getTime()}`
    const cached = await redis.get<number>(cacheKey).catch(() => null)
    const totalSeconds = cached !== null
      ? cached
      : await (async () => {
          const [result] = await db
            .select({ totalSeconds: sql<number>`COALESCE(SUM(duration_seconds), 0)` })
            .from(codingSessions)
            .where(and(
              eq(codingSessions.userId, apiKey.userId),
              eq(codingSessions.source, "ide"),
              gte(codingSessions.startedAt, startOfDay),
              lt(codingSessions.startedAt, startOfTomorrow),
            ))
          const val = Number(result?.totalSeconds ?? 0)
          // Cache for 60s — cuts Neon reads ~60x at scale
          await redis.set(cacheKey, val, { ex: 60 }).catch(() => null)
          return val
        })()

    const text = formatDuration(totalSeconds)
    const dig = digital(totalSeconds)
    const dec = decimal(totalSeconds)

    return NextResponse.json({
      data: {
        id: crypto.randomUUID(),
        user_id: apiKey.userId,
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
        categories: [
          {
            name: "coding",
            text,
            total_seconds: totalSeconds,
            digital: dig,
            decimal: dec,
          },
        ],
      },
    })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}

export async function POST(
  req: NextRequest,
) {
  try {
    // Check payload size before reading the body
    checkPayloadSize(req.headers.get("content-length"))

    const rawKey = extractApiKeyFromRequest(req)
    if (!rawKey) {
      throw new AuthError("Missing or invalid authorization scheme.")
    }

    const apiKey = await validateApiKey(rawKey)
    if (!apiKey) {
      throw new AuthError("Invalid API key.")
    }

    // Token-based rate limiting — per-key, not per-IP
    await rateLimitByKey(`apikey:${apiKey.keyHash}`)

    let body: unknown
    try {
      body = await req.json()
    } catch {
      throw new ValidationError("Invalid JSON payload.")
    }

    const rawHeartbeats = Array.isArray(body) ? body : [body]
    const sorted = rawHeartbeats.sort((a: unknown, b: unknown) => (a as { time: number }).time - (b as { time: number }).time)
    const heartbeats = sorted.map(normalizeHeartbeat)

    // Process sequentially — concurrent writes to the same user's session cache
    // cause race conditions and duplicate sessions
    for (const hb of heartbeats) {
      await processHeartbeat(hb, apiKey.userId)
    }

    // wakatime-cli expects a response with a `data.id` field.
    // Without it the CLI logs errors, though heartbeats still go through.
    return NextResponse.json({
      data: {
        id: crypto.randomUUID(),
      },
    })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}
