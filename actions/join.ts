"use server"

import { db } from "@/lib/db"
import { workspaces, workspaceMembers, workspaceInvites } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"

export async function joinWorkspace(slug: string, token: string) {
  const session = await getSession()
  if (!session?.user?.id) {
    return { error: "Unauthorized", needsAuth: true }
  }

  const [workspace] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, slug))
    .limit(1)

  if (!workspace) {
    return { error: "Workspace not found" }
  }

  // Workspace shareable link (workspace.inviteToken)
  if (workspace.inviteToken === token) {
    const existing = await db.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.workspaceId, workspace.id),
        eq(workspaceMembers.userId, session.user.id)
      ),
    })

    if (existing) {
      return { redirect: "/dashboard" }
    }

    await db.insert(workspaceMembers).values({
      workspaceId: workspace.id,
      userId: session.user.id,
      role: "developer",
    })

    revalidatePath("/dashboard")
    return { redirect: "/dashboard" }
  }

  // Email invitation (workspaceInvites table)
  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.token, token),
  })

  if (!invite) return { error: "Invalid invite link" }
  if (invite.expiresAt < new Date()) {
    await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))
    return { error: "Invite has expired" }
  }

  const userEmail = session.user.email
  if (!userEmail || invite.email !== userEmail) {
    return { error: "This invite was sent to a different email address" }
  }

  const existing = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, invite.workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })

  if (existing) return { redirect: "/dashboard" }

  await db.insert(workspaceMembers).values({
    workspaceId: invite.workspaceId,
    userId: session.user.id,
    role: invite.role,
  })
  await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))

  revalidatePath("/dashboard")
  return { redirect: "/dashboard" }
}

export async function getWorkspaceBySlug(slug: string, token: string) {
  const [workspace] = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      inviteToken: workspaces.inviteToken,
    })
    .from(workspaces)
    .where(eq(workspaces.slug, slug))
    .limit(1)

  if (!workspace) return null

  // Workspace shareable link
  if (workspace.inviteToken === token) return workspace

  // Email invitation — look up token in workspaceInvites
  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.token, token),
  })
  if (!invite || invite.workspaceId !== workspace.id) return null

  return workspace
}
