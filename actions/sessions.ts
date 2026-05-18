"use server"

import { db } from "@/lib/db"
import { codingSessions, workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createSessionSchema } from "@/lib/validations/session"
import { eq, and, desc } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import { z } from "zod"

export async function createCodingSession(data: unknown) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const parsed = createSessionSchema.safeParse(data)
  if (!parsed.success) return { error: "Invalid input" }

  // Verify user is a member of the workspace where session is created
  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, parsed.data.workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (!membership) return { error: "Unauthorized" }

  const [newSession] = await db
    .insert(codingSessions)
    .values({
      ...parsed.data,
      userId: session.user.id,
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
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const parsed = z.string().uuid().safeParse(workspaceId)
  if (!parsed.success) return { error: "Invalid workspace ID format" }

  // Verify user is a member of the queried workspace
  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (!membership) return { error: "Unauthorized" }

  const sessions = await db
    .select()
    .from(codingSessions)
    .where(eq(codingSessions.workspaceId, workspaceId))
    .orderBy(desc(codingSessions.startedAt))

  return { success: true, data: sessions }
}
