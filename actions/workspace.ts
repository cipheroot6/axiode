"use server"

import { db } from "@/lib/db"
import { workspaces, workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createWorkspaceSchema } from "@/lib/validations/workspace"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { randomBytes } from "crypto"
import { addDays } from "date-fns"
import { APP_URL } from "@/lib/constants"
import { TRIAL } from "@/lib/constants"
import { z } from "zod"

export async function updateWorkspaceName(workspaceId: string, name: string) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (!membership || (membership.role !== "primary_owner" && membership.role !== "co_owner")) return { error: "Unauthorized" }

  const trimmed = name.trim()
  if (!trimmed || trimmed.length > 100) return { error: "Name must be 1-100 characters" }

  await db.update(workspaces).set({ name: trimmed }).where(eq(workspaces.id, workspaceId))
  revalidatePath("/workspace")
  return { success: true }
}

export async function createWorkspace(data: unknown) {
  const session = await getSession()
  const parsed = createWorkspaceSchema.safeParse(data)
  if (!parsed.success) return { error: "Invalid input" }

  const { name, slug } = parsed.data

  const existing = await db.query.workspaces.findFirst({
    where: eq(workspaces.slug, slug),
  })
  if (existing) return { error: "Slug already taken" }

  const inviteToken = randomBytes(16).toString("hex")

  const [workspace] = await db
    .insert(workspaces)
    .values({
      name,
      slug,
      inviteToken,
      trialEndsAt: addDays(new Date(), TRIAL.durationDays),
    })
    .returning()

  if (!workspace.id || !session?.user?.id) return { error: "Failed to create workspace" }

  await db.insert(workspaceMembers).values({
    workspaceId: workspace.id,
    userId: session.user.id,
    role: "primary_owner",
  })

  revalidatePath("/dashboard")
  return {
    ...workspace,
    inviteLink: `${APP_URL}/join/${workspace.slug}?t=${workspace.inviteToken}`,
  }
}

export async function removeMember(workspaceId: string, userId: string) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const parsedWorkspace = z.string().uuid().safeParse(workspaceId)
  const parsedUser = z.string().uuid().safeParse(userId)
  if (!parsedWorkspace.success || !parsedUser.success) {
    return { error: "Invalid ID format" }
  }

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (!membership || (membership.role !== "primary_owner" && membership.role !== "co_owner")) return { error: "Unauthorized" }
  if (userId === session.user.id) return { error: "Cannot remove yourself" }

  await db
    .delete(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )

  revalidatePath("/team/members")
  return { success: true }
}
