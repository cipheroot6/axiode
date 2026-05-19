"use server"

import { db } from "@/lib/db"
import { workspaceInvites, workspaceMembers, workspaces } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { inviteSchema } from "@/lib/validations/invite"
import { eq, and, count } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { randomBytes } from "crypto"
import { addDays } from "date-fns"
import { APP_URL } from "@/lib/constants"
import { getMaxDevs } from "@/lib/permissions"
import { z } from "zod"

export async function inviteMember(data: { email: string; role: "co_owner" | "developer" }) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const parsed = inviteSchema.safeParse(data)
  if (!parsed.success) return { error: "Invalid input" }

  // First we need the workspace ID from the user's membership to check limits
  const membershipQuery = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })
  if (!membershipQuery) return { error: "Only workspace owners can invite members" }
  
  const guard = await requireWorkspaceRole(membershipQuery.workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) return { error: "Only workspace owners can invite members" }

  const workspaceId = membershipQuery.workspaceId
  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace) return { error: "Workspace not found" }

  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId))

  const maxDevs = getMaxDevs(workspace.plan)
  if (memberCount >= maxDevs) {
    return { error: `Workspace is at maximum capacity (${maxDevs} members).` }
  }

  const existingInvite = await db.query.workspaceInvites.findFirst({
    where: and(
      eq(workspaceInvites.workspaceId, workspaceId),
      eq(workspaceInvites.email, parsed.data.email)
    ),
  })
  if (existingInvite) return { error: "Invite already sent to this email" }

  const token = randomBytes(16).toString("hex")
  await db.insert(workspaceInvites).values({
    workspaceId,
    email: parsed.data.email,
    token,
    role: parsed.data.role,
    expiresAt: addDays(new Date(), 7),
  })

  revalidatePath("/team/members")
  return {
    success: true,
    inviteLink: `${APP_URL}/join/${workspace.slug}?t=${token}`,
  }
}

export async function acceptInvite(token: string) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized", needsAuth: true }

  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.token, token),
  })
  if (!invite) return { error: "Invite not found or expired" }
  if (invite.expiresAt < new Date()) {
    await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))
    return { error: "Invite has expired" }
  }

  const userEmail = session.user.email
  if (!userEmail || invite.email !== userEmail) {
    return { error: "This invite was sent to a different email address" }
  }

  const existingMember = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, invite.workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (existingMember) return { redirect: "/dashboard" }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, invite.workspaceId),
  })
  if (!workspace) return { error: "Workspace not found" }

  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, invite.workspaceId))

  const maxDevs = getMaxDevs(workspace.plan)
  if (memberCount >= maxDevs) {
    return { error: "Workspace is at maximum capacity." }
  }

  await db.insert(workspaceMembers).values({
    workspaceId: invite.workspaceId,
    userId: session.user.id,
    role: invite.role,
  })
  await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))

  revalidatePath("/dashboard")
  return { success: true, workspaceId: invite.workspaceId }
}

export async function revokeInvite(inviteId: string) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const parsed = z.string().uuid().safeParse(inviteId)
  if (!parsed.success) return { error: "Invalid invite ID format" }

  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.id, inviteId),
  })
  if (!invite) return { error: "Invite not found" }

  const guard = await requireWorkspaceRole(invite.workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) return { error: guard.error }

  await db.delete(workspaceInvites).where(eq(workspaceInvites.id, inviteId))

  revalidatePath("/team/members")
  return { success: true }
}
