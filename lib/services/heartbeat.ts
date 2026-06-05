import { db } from "@/lib/db"
import { codingSessions, workspaceMembers } from "@/lib/db/schema"
import { eq, and, desc, asc, lte } from "drizzle-orm"
import { z } from "zod"
import { ValidationError, NotFoundError } from "@/lib/errors"
import { redis } from "@/lib/upstash/redis"

const FLUSH_DELAY_SECONDS = 1200 // 20 minutes — matches session gap + buffer

async function scheduleSessionFlush(userId: string, sessionId: string) {
  try {
    const token = process.env.QSTASH_TOKEN
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://axiode.vercel.app"
    if (!token) return

    await fetch("https://qstash.upstash.io/v2/publish/" + encodeURIComponent(`${appUrl}/api/worker/flush-session`), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Upstash-Delay": `${FLUSH_DELAY_SECONDS}s`,
      },
      body: JSON.stringify({ userId, sessionId, scheduledAt: Date.now() }),
    })
  } catch (err) {
    // Non-fatal — session will still be flushed on next heartbeat if user resumes
    console.error("Failed to schedule session flush:", err)
  }
}

// Accept both axiode native and WakaTime-for-IDE heartbeat format.
// WakaTime sends via wakatime-cli with camelCase field names.
export const heartbeatSchema = z.object({
  time: z.number(),

  entity: z.string().optional(),
  file: z.string().optional(),

  project: z.string().optional(),
  alternate_project: z.string().optional(),

  is_write: z.boolean().optional(),
  isWrite: z.boolean().optional(),

  language: z.string().optional(),
  category: z.string().optional(),
  type: z.string().optional(),
  entity_type: z.string().optional(),

  lineno: z.number().optional(),
  cursorpos: z.number().optional(),
  lines: z.number().optional(),
  lines_in_file: z.number().optional(),

  ai_line_changes: z.number().optional(),
  human_line_changes: z.number().optional(),
  agent: z.string().optional(),

  plugin: z.string().optional(),
  is_unsaved_entity: z.boolean().optional(),
  local_file: z.string().optional(),
  project_folder: z.string().optional(),
  project_root_count: z.number().optional(),
})

export const SESSION_GAP_SECONDS = 900 // 15 minutes, matching WakaTime standard

export type NormalizedHeartbeat = {
  time: number
  file: string
  project: string | undefined
  isWrite: boolean
  language: string | undefined
  category: string | undefined
  entityType: string | undefined
  lineno: number | undefined
  cursorpos: number | undefined
  linesInFile: number | undefined
  ai_line_changes: number | undefined
  human_line_changes: number | undefined
  agent: string | undefined
  plugin: string | undefined
  is_unsaved_entity: boolean | undefined
  local_file: string | undefined
  project_folder: string | undefined
  project_root_count: number | undefined
}

export function normalizeHeartbeat(raw: unknown): NormalizedHeartbeat {
  const parsed = heartbeatSchema.parse(raw)

  const file = parsed.entity ?? parsed.file
  if (!file) {
    throw new ValidationError("Either 'entity' or 'file' is required.")
  }

  return {
    time: parsed.time,
    file,
    project: parsed.alternate_project ?? parsed.project,
    isWrite: parsed.is_write ?? parsed.isWrite ?? false,
    language: parsed.language ? parsed.language.slice(0, 50) : undefined,
    category: parsed.category,
    entityType: parsed.entity_type ?? parsed.type,
    lineno: parsed.lineno,
    cursorpos: parsed.cursorpos,
    linesInFile: parsed.lines_in_file ?? parsed.lines,
    ai_line_changes: parsed.ai_line_changes,
    human_line_changes: parsed.human_line_changes,
    agent: parsed.agent,
    plugin: parsed.plugin,
    is_unsaved_entity: parsed.is_unsaved_entity,
    local_file: parsed.local_file,
    project_folder: parsed.project_folder,
    project_root_count: parsed.project_root_count,
  }
}

export function inferProjectFromPath(filePath?: string): string | undefined {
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

export type IdeSessionCache = {
  id: string
  startedAt: number
  endedAt: number
  language: string | null
  project: string | null
  lastDbWriteAt: number
  aiLineChanges: number
  humanLineChanges: number
}

async function resolveWorkspaceId(userId: string): Promise<string> {
  const wsCacheKey = `axiode:user:${userId}:workspaceId`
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
      .where(eq(workspaceMembers.userId, userId))
      .orderBy(asc(workspaceMembers.createdAt))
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

  return workspaceId
}

export async function getCachedSession(userId: string): Promise<IdeSessionCache | null> {
  const key = `axiode:user:${userId}:active-ide-session`
  try {
    return await redis.get<IdeSessionCache>(key)
  } catch (err) {
    console.error("Failed to read active session from cache:", err)
    return null
  }
}

export async function setCachedSession(userId: string, session: IdeSessionCache): Promise<void> {
  const key = `axiode:user:${userId}:active-ide-session`
  try {
    await redis.set(key, session, { ex: 3600 }) // 1 hour — safely outlasts the flush schedule delay
  } catch (err) {
    console.error("Failed to write session cache:", err)
  }
}

export async function deleteCachedSession(userId: string): Promise<void> {
  const key = `axiode:user:${userId}:active-ide-session`
  try {
    await redis.del(key)
  } catch (err) {
    console.error("Failed to delete session cache:", err)
  }
}

function buildSessionUpdate(hb: NormalizedHeartbeat, occurredAt: Date, sessionObj?: IdeSessionCache) {
  const update: Record<string, unknown> = {
    endedAt: occurredAt,
    language: hb.language,
    category: hb.category,
    aiLineChanges: sessionObj ? sessionObj.aiLineChanges : hb.ai_line_changes,
    humanLineChanges: sessionObj ? sessionObj.humanLineChanges : hb.human_line_changes,
    agent: hb.agent,
    entityType: hb.entityType,
    isWrite: hb.isWrite,
    plugin: hb.plugin,
    lineNo: hb.lineno,
    cursorPos: hb.cursorpos,
    linesInFile: hb.linesInFile,
  }

  // Filter out any undefined fields to prevent unwanted update states or query compilation crashes
  return Object.fromEntries(
    Object.entries(update).filter(([, value]) => value !== undefined)
  )
}

export async function processHeartbeat(
  hb: NormalizedHeartbeat,
  userId: string,
) {
  const lockKey = `axiode:user:${userId}:session-write-lock`
  let lockAcquired = false
  for (let i = 0; i < 3; i++) {
    lockAcquired = await redis.set(lockKey, "1", { nx: true, ex: 3 }) === "OK"
    if (lockAcquired) break
    await new Promise(r => setTimeout(r, 500))
  }

  try {
    const now = Math.floor(Date.now() / 1000)
    const ONE_MINUTE = 60
  if (hb.time > now + ONE_MINUTE) {
    throw new ValidationError("Heartbeat timestamp is out of bounds (in the future).")
  }

  const occurredAt = new Date(hb.time * 1000)
  const inferredProject = hb.project ?? inferProjectFromPath(hb.file)
  const workspaceId = await resolveWorkspaceId(userId)

  let cachedSession = await getCachedSession(userId)
  const nowMs = occurredAt.getTime()

  if (cachedSession && (nowMs - cachedSession.endedAt) / 1000 <= SESSION_GAP_SECONDS) {
    cachedSession.aiLineChanges = (cachedSession.aiLineChanges || 0) + (hb.ai_line_changes || 0)
    cachedSession.humanLineChanges = (cachedSession.humanLineChanges || 0) + (hb.human_line_changes || 0)

    const durationSeconds = Math.floor((nowMs - cachedSession.startedAt) / 1000)
    const elapsedSinceLastWrite = (nowMs - cachedSession.lastDbWriteAt) / 1000

    // Write to DB every 30s (was 60s — too long, caused 0s for short sessions)
    if (elapsedSinceLastWrite >= 30) {
      await db
        .update(codingSessions)
        .set({
          ...buildSessionUpdate(hb, occurredAt, cachedSession),
          durationSeconds,
          project: inferredProject ?? cachedSession.project,
        })
        .where(eq(codingSessions.id, cachedSession.id))

      cachedSession.lastDbWriteAt = nowMs

      // Schedule a delayed flush — captures final duration if user stops coding
      // The worker checks if user resumed (has newer heartbeats) before flushing
      scheduleSessionFlush(userId, cachedSession.id)

      // Invalidate statusbar cache so next fetch shows updated duration
      await redis.del(`axiode:statusbar:today:${userId}`).catch(() => null)
    }

    cachedSession.endedAt = nowMs
    cachedSession.language = hb.language ?? cachedSession.language
    await setCachedSession(userId, cachedSession)
    return
  }

  // Session gap exceeded — flush final duration of old session before starting new one
  if (cachedSession) {
    const finalDuration = Math.floor((cachedSession.endedAt - cachedSession.startedAt) / 1000)
    if (finalDuration > 0) {
      await db
        .update(codingSessions)
        .set({ durationSeconds: finalDuration, endedAt: new Date(cachedSession.endedAt) })
        .where(eq(codingSessions.id, cachedSession.id))
    }
  }

  const [recentSession] = await db
    .select()
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        eq(codingSessions.source, "ide"),
        lte(codingSessions.startedAt, occurredAt),
      ),
    )
    .orderBy(desc(codingSessions.endedAt))
    .limit(1)

  if (
    recentSession &&
    (nowMs - recentSession.endedAt.getTime()) / 1000 <= SESSION_GAP_SECONDS
  ) {
    const newEndedAt = Math.max(nowMs, recentSession.endedAt.getTime())
    const durationSeconds = Math.floor((newEndedAt - recentSession.startedAt.getTime()) / 1000)
    
    cachedSession = {
      id: recentSession.id,
      startedAt: recentSession.startedAt.getTime(),
      endedAt: newEndedAt,
      language: hb.language ?? recentSession.language,
      project: recentSession.project,
      lastDbWriteAt: nowMs,
      aiLineChanges: (recentSession.aiLineChanges ?? 0) + (hb.ai_line_changes ?? 0),
      humanLineChanges: (recentSession.humanLineChanges ?? 0) + (hb.human_line_changes ?? 0),
    }

    await db
      .update(codingSessions)
      .set({
        ...buildSessionUpdate(hb, occurredAt, cachedSession),
        durationSeconds,
        project: inferredProject ?? recentSession.project,
      })
      .where(eq(codingSessions.id, recentSession.id))
  } else {
    try {
      const [newSession] = await db
        .insert(codingSessions)
        .values({
          userId,
          workspaceId,
          project: inferredProject ?? null,
          source: "ide",
          durationSeconds: 0,
          startedAt: occurredAt,
          endedAt: occurredAt,
          ...buildSessionUpdate(hb, occurredAt),
        })
        .returning()

      cachedSession = {
        id: newSession.id,
        startedAt: occurredAt.getTime(),
        endedAt: occurredAt.getTime(),
        language: hb.language ?? null,
        project: inferredProject ?? null,
        lastDbWriteAt: occurredAt.getTime(),
        aiLineChanges: hb.ai_line_changes ?? 0,
        humanLineChanges: hb.human_line_changes ?? 0,
      }

      // Schedule initial flush in case user only codes briefly
      scheduleSessionFlush(userId, newSession.id)
    } catch (err: any) {
      // Foreign key violation — userId doesn't exist in users table.
      // This means the API key cache has a stale userId. Invalidate it.
      if (err?.cause?.code === "23503" || err?.code === "23503") {
        console.error(`processHeartbeat: userId ${userId} not in users table — invalidating API key cache`)
        // Use a reverse lookup key set during API key validation instead of scanning all keys
        const reverseKey = `axiode:userid:${userId}:apikey-cache-keys`
        const cacheKeys = await redis.smembers(reverseKey).catch(() => [])
        if (cacheKeys.length > 0) {
          await redis.del(...cacheKeys).catch(() => null)
          await redis.del(reverseKey).catch(() => null)
        }
        return
      }
      throw err
    }
  }

  await setCachedSession(userId, cachedSession)

  } finally {
    if (lockAcquired) {
      await redis.del(lockKey).catch(() => null)
    }
  }
}
