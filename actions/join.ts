"use server"

import { db } from "@/lib/db"
import { workspaces, workspaceMembers, workspaceInvites } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq, and, count } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, NotFoundError } from "@/lib/errors"
import { invalidateWorkspaceMemberCache } from "@/lib/auth/guards"
import { getMaxDevs } from "@/lib/permissions"

import crypto from "crypto"

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf-8")
  const bufB = Buffer.from(b, "utf-8")
  if (bufA.length !== bufB.length) {
    return false
  }
  return crypto.timingSafeEqual(bufA, bufB)
}

export const joinWorkspace = safeAction(async (slug: string, token: string) => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("You must be logged in to join a workspace.")
  }

  const [workspace] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, slug))
    .limit(1)

  if (!workspace) {
    throw new NotFoundError("Workspace not found")
  }

  // Workspace shareable link (workspace.inviteToken)
  if (timingSafeCompare(workspace.inviteToken, token)) {
    await db.transaction(async (tx) => {
      // 1. Lock the workspace row for update
      const [lockedWorkspace] = await tx
        .select()
        .from(workspaces)
        .where(eq(workspaces.id, workspace.id))
        .for("update")

      if (!lockedWorkspace) {
        throw new NotFoundError("Workspace not found")
      }

      const existing = await tx.query.workspaceMembers.findFirst({
        where: and(
          eq(workspaceMembers.workspaceId, workspace.id),
          eq(workspaceMembers.userId, session.user.id)
        ),
      })

      if (existing) {
        return
      }

      const [{ value: memberCount }] = await tx
        .select({ value: count() })
        .from(workspaceMembers)
        .where(eq(workspaceMembers.workspaceId, workspace.id))

      const maxDevs = getMaxDevs(lockedWorkspace.plan)
      if (memberCount >= maxDevs) {
        throw new ValidationError(`Workspace is at maximum capacity (${maxDevs} members).`)
      }

      await tx.insert(workspaceMembers).values({
        workspaceId: workspace.id,
        userId: session.user.id,
        role: "developer",
      })
    })

    await invalidateWorkspaceMemberCache(workspace.id, session.user.id)

    revalidatePath("/dashboard")
    return { redirectTo: "/dashboard" }
  }

  // Email invitation (workspaceInvites table)
  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.token, token),
  })

  if (!invite) throw new ValidationError("Invalid invite link")
  if (invite.expiresAt < new Date()) {
    await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))
    throw new ValidationError("Invite has expired")
  }

  const userEmail = session.user.email
  if (!userEmail || invite.email !== userEmail) {
    throw new ValidationError("This invite was sent to a different email address")
  }

  await db.transaction(async (tx) => {
    // 1. Lock the workspace row for update
    const [lockedWorkspace] = await tx
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, invite.workspaceId))
      .for("update")

    if (!lockedWorkspace) {
      throw new NotFoundError("Workspace not found")
    }

    const existing = await tx.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.workspaceId, invite.workspaceId),
        eq(workspaceMembers.userId, session.user.id)
      ),
    })

    if (existing) return

    const [{ value: memberCount }] = await tx
      .select({ value: count() })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, invite.workspaceId))

    const maxDevs = getMaxDevs(lockedWorkspace.plan)
    if (memberCount >= maxDevs) {
      throw new ValidationError(`Workspace is at maximum capacity (${maxDevs} members).`)
    }

    await tx.insert(workspaceMembers).values({
      workspaceId: invite.workspaceId,
      userId: session.user.id,
      role: invite.role,
    })
    await tx.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))
  })

  await invalidateWorkspaceMemberCache(invite.workspaceId, session.user.id)

  revalidatePath("/dashboard")
  return { redirectTo: "/dashboard" }
})

export const getWorkspaceBySlug = safeAction(async (slug: string, token: string) => {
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

  const result = {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
  }

  // Workspace shareable link
  if (timingSafeCompare(workspace.inviteToken, token)) return result

  // Email invitation — look up token in workspaceInvites
  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.token, token),
  })
  if (!invite || invite.workspaceId !== workspace.id) return null

  return result
})
