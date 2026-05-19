"use server"

import { db } from "@/lib/db"
import { codingSessions, workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createSessionSchema } from "@/lib/validations/session"
import { eq, and, desc } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"

import { z } from "zod"

export async function createCodingSession(data: unknown) {
  const parsed = createSessionSchema.safeParse(data)
  if (!parsed.success) return { error: "Invalid input" }

  const guard = await requireWorkspaceRole(parsed.data.workspaceId)
  if (!guard.success) return { error: guard.error }
  
  const userId = guard.data.userId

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
  return { success: true, data: newSession }
}

export async function deleteSession(sessionId: string) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const parsed = z.string().uuid().safeParse(sessionId)
  if (!parsed.success) return { error: "Invalid session ID format" }

  const [deleted] = await db
    .delete(codingSessions)
    .where(and(eq(codingSessions.id, sessionId), eq(codingSessions.userId, session.user.id)))
    .returning()

  if (!deleted) return { error: "Session not found" }

  revalidatePath("/sessions")
  revalidatePath("/dashboard")
  return { success: true }
}

export async function getSessions(workspaceId: string) {
  const guard = await requireWorkspaceRole(workspaceId)
  if (!guard.success) return { error: guard.error }

  const sessions = await db
    .select()
    .from(codingSessions)
    .where(eq(codingSessions.workspaceId, workspaceId))
    .orderBy(desc(codingSessions.startedAt))

  return { success: true, data: sessions }
}
