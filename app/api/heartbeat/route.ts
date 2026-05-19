import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { codingSessions, workspaceMembers } from "@/lib/db/schema"
import { validateApiKey } from "@/lib/auth/api-keys"
import { eq, and, desc } from "drizzle-orm"
import { z } from "zod"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, ValidationError, NotFoundError, AppError } from "@/lib/errors"
import { redis } from "@/lib/upstash/redis"

const heartbeatSchema = z.object({
  language: z.string().max(50).optional(),
  file: z.string().max(255).optional(),
  project: z.string().max(100).optional(),
  time: z.number(),
  isWrite: z.boolean().optional(),
})

const SESSION_GAP_SECONDS = 120

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization")
    if (!authHeader?.startsWith("Bearer ")) {
      throw new AuthError("Missing or invalid authorization scheme.")
    }

    const rawKey = authHeader.slice(7)
    const apiKey = await validateApiKey(rawKey)
    if (!apiKey) {
      throw new AuthError("Invalid API key.")
    }

    let body: unknown
    try {
      body = await req.json()
    } catch {
      throw new ValidationError("Invalid JSON payload.")
    }

    const parsed = heartbeatSchema.safeParse(body)
    if (!parsed.success) {
      const errorMsg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
      throw new ValidationError(errorMsg)
    }

    const { language, file, project, time } = parsed.data

    const now = Math.floor(Date.now() / 1000)
    const driftSeconds = Math.abs(now - time)
    if (driftSeconds > 300) {
      throw new ValidationError("Heartbeat timestamp is out of bounds (max 5 minutes drift allowed).")
    }

    const occurredAt = new Date(time * 1000)
    const inferredProject = project ?? inferProjectFromPath(file)

    // 1. Resolve User Workspace ID (Redis Caching layer)
    const wsCacheKey = `devpulse:user:${apiKey.userId}:workspaceId`
    let workspaceId: string | null = null
    try {
      workspaceId = await redis.get<string>(wsCacheKey)
    } catch (err) {
      console.error("Failed to read workspace ID from cache:", err)
    }

    if (!workspaceId) {
      const [membership] = await db
        .select({ workspaceId: workspaceMembers.workspaceId })
        .from(workspaceMembers)
        .where(eq(workspaceMembers.userId, apiKey.userId))
        .limit(1)

      if (!membership) {
        throw new NotFoundError("No active workspace found for this user.")
      }
      workspaceId = membership.workspaceId
      try {
        await redis.set(wsCacheKey, workspaceId, { ex: 3600 })
      } catch (err) {
        console.error("Failed to write workspace ID to cache:", err)
      }
    }

    // 2. Fetch Active IDE Session State from Redis Cache
    const sessionCacheKey = `devpulse:user:${apiKey.userId}:active-ide-session`
    type IdeSessionCache = {
      id: string
      startedAt: number
      endedAt: number
      language: string | null
      project: string | null
      lastDbWriteAt: number
    }
    let cachedSession: IdeSessionCache | null = null

    try {
      cachedSession = await redis.get<IdeSessionCache>(sessionCacheKey)
    } catch (err) {
      console.error("Failed to read active session from cache:", err)
    }

    const nowMs = occurredAt.getTime()

    if (
      cachedSession &&
      (nowMs - cachedSession.endedAt) / 1000 <= SESSION_GAP_SECONDS
    ) {
      // A. Continue cached session
      const durationSeconds = Math.floor((nowMs - cachedSession.startedAt) / 1000)
      const elapsedSinceLastWrite = (nowMs - cachedSession.lastDbWriteAt) / 1000

      if (elapsedSinceLastWrite >= 60) {
        // Throttled DB write: sync updates to PostgreSQL only once every 60 seconds
        await db
          .update(codingSessions)
          .set({
            endedAt: occurredAt,
            durationSeconds,
            language: language ?? cachedSession.language,
          })
          .where(eq(codingSessions.id, cachedSession.id))

        cachedSession.endedAt = nowMs
        cachedSession.lastDbWriteAt = nowMs
        cachedSession.language = language ?? cachedSession.language
      } else {
        // Bypass DB write entirely: just record progress in Redis memory
        cachedSession.endedAt = nowMs
        cachedSession.language = language ?? cachedSession.language
      }

      try {
        await redis.set(sessionCacheKey, cachedSession, { ex: 300 })
      } catch (err) {
        console.error("Failed to update active session cache:", err)
      }
    } else {
      // B. Cache miss or session gap exceeded: Query database for fallback recovery or create a new session
      const [recentSession] = await db
        .select()
        .from(codingSessions)
        .where(
          and(
            eq(codingSessions.userId, apiKey.userId),
            eq(codingSessions.source, "ide")
          )
        )
        .orderBy(desc(codingSessions.endedAt))
        .limit(1)

      if (
        recentSession &&
        (nowMs - recentSession.endedAt.getTime()) / 1000 <= SESSION_GAP_SECONDS
      ) {
        // Continue active session and sync in database
        const durationSeconds = Math.floor((nowMs - recentSession.startedAt.getTime()) / 1000)
        await db
          .update(codingSessions)
          .set({
            endedAt: occurredAt,
            durationSeconds,
            language: language ?? recentSession.language,
          })
          .where(eq(codingSessions.id, recentSession.id))

        cachedSession = {
          id: recentSession.id,
          startedAt: recentSession.startedAt.getTime(),
          endedAt: nowMs,
          language: language ?? recentSession.language,
          project: recentSession.project,
          lastDbWriteAt: nowMs,
        }
      } else {
        // Create brand new session row in PostgreSQL
        const [newSession] = await db
          .insert(codingSessions)
          .values({
            userId: apiKey.userId,
            workspaceId: workspaceId,
            language: language ?? null,
            project: inferredProject ?? null,
            source: "ide",
            durationSeconds: 0,
            startedAt: occurredAt,
            endedAt: occurredAt,
          })
          .returning()

        cachedSession = {
          id: newSession.id,
          startedAt: occurredAt.getTime(),
          endedAt: occurredAt.getTime(),
          language: language ?? null,
          project: inferredProject ?? null,
          lastDbWriteAt: occurredAt.getTime(),
        }
      }

      try {
        await redis.set(sessionCacheKey, cachedSession, { ex: 300 })
      } catch (err) {
        console.error("Failed to write initial session cache:", err)
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}

function inferProjectFromPath(filePath?: string): string | undefined {
  if (!filePath) return undefined
  const normalized = filePath.replace(/\\/g, "/")
  const parts = normalized.split("/")
  const rootDirs = new Set([
    "projects",
    "code",
    "dev",
    "repos",
    "workspace",
    "src",
  ])
  for (let i = parts.length - 2; i >= 0; i--) {
    if (rootDirs.has(parts[i]) && parts[i + 1]) {
      return parts[i + 1]
    }
  }
  return undefined
}
