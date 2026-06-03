import { NextRequest, NextResponse } from "next/server"
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs"
import { db } from "@/lib/db"
import { codingSessions } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { redis } from "@/lib/upstash/redis"
import {
  getCachedSession,
  deleteCachedSession,
  SESSION_GAP_SECONDS,
} from "@/lib/services/heartbeat"

async function handler(req: NextRequest) {
  const { userId, sessionId } = await req.json()

  if (!userId || !sessionId) {
    return NextResponse.json({ error: "Missing userId or sessionId" }, { status: 400 })
  }

  const cachedSession = await getCachedSession(userId)
  const nowMs = Date.now()

  // 1. If cached session is still active and matches our scheduled sessionId
  if (cachedSession && cachedSession.id === sessionId) {
    const idleSeconds = (nowMs - cachedSession.endedAt) / 1000

    // Only flush if user has been idle for at least the session gap
    if (idleSeconds >= SESSION_GAP_SECONDS) {
      const finalDuration = Math.floor((cachedSession.endedAt - cachedSession.startedAt) / 1000)

      if (finalDuration > 0) {
        await db
          .update(codingSessions)
          .set({
            durationSeconds: finalDuration,
            endedAt: new Date(cachedSession.endedAt),
          })
          .where(eq(codingSessions.id, sessionId))
      }

      // Evict active session from Redis cache so subsequent heartbeats start a new session
      await deleteCachedSession(userId)

      // Invalidate statusbar cache for the day of this session
      const startOfDay = new Date(cachedSession.endedAt)
      startOfDay.setUTCHours(0, 0, 0, 0)
      await redis.del(`axiode:statusbar:today:${userId}:${startOfDay.getTime()}`).catch(() => null)

      return NextResponse.json({ flushed: true, reason: "idle_threshold_reached", sessionId })
    }

    return NextResponse.json({ flushed: false, reason: "user_still_coding", sessionId })
  }

  // 2. Fallback: If cache expired/missing, check the DB to ensure final duration was written
  const dbSession = await db.query.codingSessions.findFirst({
    where: eq(codingSessions.id, sessionId),
  })

  if (!dbSession) {
    return NextResponse.json({ error: "Session not found in database" }, { status: 404 })
  }

  const dbDuration = dbSession.durationSeconds ?? 0
  const computedDuration = Math.floor((dbSession.endedAt.getTime() - dbSession.startedAt.getTime()) / 1000)

  if (dbDuration !== computedDuration && computedDuration > 0) {
    await db
      .update(codingSessions)
      .set({
        durationSeconds: computedDuration,
      })
      .where(eq(codingSessions.id, sessionId))

    // Invalidate statusbar cache for the day of this session
    const startOfDay = new Date(dbSession.endedAt)
    startOfDay.setUTCHours(0, 0, 0, 0)
    await redis.del(`axiode:statusbar:today:${userId}:${startOfDay.getTime()}`).catch(() => null)

    return NextResponse.json({ flushed: true, reason: "db_fallback_mismatch_corrected", sessionId })
  }

  return NextResponse.json({ flushed: false, reason: "already_processed_or_no_duration", sessionId })
}

export const POST = verifySignatureAppRouter(handler)
