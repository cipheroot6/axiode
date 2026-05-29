"use server"

import { db } from "@/lib/db"
import { codingSessions } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createSessionSchema } from "@/lib/validations/session"
import { eq, and, desc } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, ForbiddenError, NotFoundError } from "@/lib/errors"
import { rateLimitByKey } from "@/lib/rate-limit"

export const createCodingSession = safeAction(async (data: unknown) => {
  const parsed = createSessionSchema.safeParse(data)
  if (!parsed.success) {
    const errorMsg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
    throw new ValidationError(errorMsg)
  }

  const guard = await requireWorkspaceRole(parsed.data.workspaceId)
  if (!guard.success) throw new ForbiddenError(guard.error)
  
  const userId = guard.data.userId

  // Rate limit manual session creation: max 10 per minute per user
  await rateLimitByKey(`action:createSession:${userId}`, 10, 60)

  const [newSession] = await db
    .insert(codingSessions)
    .values({
      ...parsed.data,
      userId,
      source: "manual",
    })
    .returning()

  revalidatePath("/sessions")
  revalidatePath("/dashboard")
  return newSession
})

export const deleteSession = safeAction(async (sessionId: string) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const parsed = z.string().uuid().safeParse(sessionId)
  if (!parsed.success) throw new ValidationError("Invalid session ID format")

  const [deleted] = await db
    .delete(codingSessions)
    .where(and(eq(codingSessions.id, sessionId), eq(codingSessions.userId, session.user.id)))
    .returning()

  if (!deleted) throw new NotFoundError("Session not found")

  revalidatePath("/sessions")
  revalidatePath("/dashboard")
})

export const getSessions = safeAction(async (workspaceId: string) => {
  const guard = await requireWorkspaceRole(workspaceId)
  if (!guard.success) throw new ForbiddenError(guard.error)

  const { userId, role } = guard.data

  const whereClause = (role === "primary_owner" || role === "co_owner")
    ? eq(codingSessions.workspaceId, workspaceId)
    : and(
        eq(codingSessions.workspaceId, workspaceId),
        eq(codingSessions.userId, userId)
      )

  const sessions = await db
    .select()
    .from(codingSessions)
    .where(whereClause)
    .orderBy(desc(codingSessions.startedAt))

  return sessions
})
