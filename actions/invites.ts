"use server"

import { db } from "@/lib/db"
import { workspaceInvites, workspaceMembers, workspaces, users } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { inviteSchema } from "@/lib/validations/invite"
import { eq, and, count } from "drizzle-orm"
import { requireWorkspaceRole, invalidateWorkspaceMemberCache } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { randomBytes } from "crypto"
import { addDays } from "date-fns"
import { APP_URL } from "@/lib/constants"
import { getMaxDevs } from "@/lib/permissions"
import { z } from "zod"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, ConflictError, NotFoundError, ForbiddenError } from "@/lib/errors"

export const inviteMember = safeAction(async (data: { workspaceId: string; email: string; role: "co_owner" | "developer" }) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const parsed = inviteSchema.safeParse({ email: data.email, role: data.role })
  if (!parsed.success) {
    const errorMsg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
    throw new ValidationError(errorMsg)
  }

  const { workspaceId } = data
  if (!workspaceId) {
    throw new ValidationError("Workspace ID is required.")
  }

  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError("Only workspace owners can invite members")

    // Note: Neon HTTP driver does not support interactive transactions
    const [workspace] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))

    if (!workspace) throw new NotFoundError("Workspace not found")

    // BUG-04: Prevent inviting a user who is already a member of the workspace
    const userWithEmail = await db.query.users.findFirst({
      where: eq(users.email, parsed.data.email),
    })
    if (userWithEmail) {
      const isAlreadyMember = await db.query.workspaceMembers.findFirst({
        where: and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, userWithEmail.id)
        ),
      })
      if (isAlreadyMember) {
        throw new ConflictError("This user is already a member of this workspace.")
      }
    }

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

  // Note: Neon HTTP driver does not support interactive transactions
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

    const [lockedWorkspace] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, invite.workspaceId))

    if (!lockedWorkspace) throw new NotFoundError("Workspace not found")

    const existingMember = await db.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.workspaceId, invite.workspaceId),
        eq(workspaceMembers.userId, session.user.id)
      ),
    })

    if (existingMember) {
      // BUG-03: Cleanup/delete orphaned invite token since member already exists
      await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))
      return { alreadyMember: true, workspaceId: invite.workspaceId }
    }

    const [{ value: memberCount }] = await db
      .select({ value: count() })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, invite.workspaceId))

    const maxDevs = getMaxDevs(lockedWorkspace.plan)
    if (memberCount >= maxDevs) {
      throw new ConflictError("Workspace is at maximum capacity.")
    }

    await db.insert(workspaceMembers).values({
      workspaceId: invite.workspaceId,
      userId: session.user.id,
      role: invite.role,
    })

    await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id))

    await invalidateWorkspaceMemberCache(invite.workspaceId, session.user.id)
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
