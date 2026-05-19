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
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, ConflictError, NotFoundError, ForbiddenError } from "@/lib/errors"

export const inviteMember = safeAction(async (data: { email: string; role: "co_owner" | "developer" }) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const parsed = inviteSchema.safeParse(data)
  if (!parsed.success) {
    const errorMsg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
    throw new ValidationError(errorMsg)
  }

  const membershipQuery = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })
  if (!membershipQuery) throw new ForbiddenError("Only workspace owners can invite members")
  
  const guard = await requireWorkspaceRole(membershipQuery.workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError("Only workspace owners can invite members")

  const workspaceId = membershipQuery.workspaceId
  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace) throw new NotFoundError("Workspace not found")

  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId))

  const maxDevs = getMaxDevs(workspace.plan)
  if (memberCount >= maxDevs) {
    throw new ConflictError(`Workspace is at maximum capacity (${maxDevs} members).`)
  }

  const existingInvite = await db.query.workspaceInvites.findFirst({
    where: and(
      eq(workspaceInvites.workspaceId, workspaceId),
      eq(workspaceInvites.email, parsed.data.email)
    ),
  })
  if (existingInvite) throw new ConflictError("Invite already sent to this email")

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
    inviteLink: `${APP_URL}/join/${workspace.slug}?t=${token}`,
  }
})

export const acceptInvite = safeAction(async (token: string) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError("You must be logged in to accept invitations.")

  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.token, token),
  })
  if (!invite) throw new NotFoundError("Invite not found or expired")
  
  if (invite.expiresAt < new Date()) {
    await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))
    throw new ValidationError("Invite has expired")
  }

  const userEmail = session.user.email
  if (!userEmail || invite.email !== userEmail) {
    throw new ValidationError("This invite was sent to a different email address")
  }

  const existingMember = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, invite.workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (existingMember) {
    return { alreadyMember: true, workspaceId: invite.workspaceId }
  }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, invite.workspaceId),
  })
  if (!workspace) throw new NotFoundError("Workspace not found")

  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, invite.workspaceId))

  const maxDevs = getMaxDevs(workspace.plan)
  if (memberCount >= maxDevs) {
    throw new ConflictError("Workspace is at maximum capacity.")
  }

  await db.insert(workspaceMembers).values({
    workspaceId: invite.workspaceId,
    userId: session.user.id,
    role: invite.role,
  })
  await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))

  revalidatePath("/dashboard")
  return { workspaceId: invite.workspaceId }
})

export const revokeInvite = safeAction(async (inviteId: string) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const parsed = z.string().uuid().safeParse(inviteId)
  if (!parsed.success) throw new ValidationError("Invalid invite ID format")

  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.id, inviteId),
  })
  if (!invite) throw new NotFoundError("Invite not found")

  const guard = await requireWorkspaceRole(invite.workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  await db.delete(workspaceInvites).where(eq(workspaceInvites.id, inviteId))

  revalidatePath("/team/members")
})
