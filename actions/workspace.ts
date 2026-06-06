"use server"

import { db } from "@/lib/db"
import { randomBytes } from "crypto"
import { workspaces, workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createWorkspaceSchema } from "@/lib/validations/workspace"
import { eq, and, ne } from "drizzle-orm"
import { requireWorkspaceRole, invalidateWorkspaceMemberCache } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { addDays } from "date-fns"
import { sendEmail } from "@/lib/email/client"
import { buildOtpEmailTemplate } from "@/lib/email/templates"
import { APP_URL, TRIAL } from "@/lib/constants"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, ForbiddenError, ConflictError } from "@/lib/errors"
import { createSecureToken, validateSecureToken } from "@/lib/auth/otp"
import { rateLimitByKey } from "@/lib/rate-limit"
import { after } from "next/server"

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")           // Replace spaces with -
    .replace(/[^\w\-]+/g, "")       // Remove all non-word chars
    .replace(/\-\-+/g, "-")         // Replace multiple - with single -
    .replace(/^-+/, "")             // Trim - from start
    .replace(/-+$/, "")             // Trim - from end
}

export const updateWorkspaceName = safeAction(async (workspaceId: string, name: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  const trimmed = name.trim()
  if (!trimmed || trimmed.length > 100) {
    throw new ValidationError("Name must be 1-100 characters")
  }

  const slug = slugify(trimmed)
  if (slug.length < 2 || slug.length > 50) {
    throw new ValidationError("Workspace name must produce a valid URL slug of 2-50 characters")
  }

  // Check if this slug is already taken by another workspace
  const existing = await db.query.workspaces.findFirst({
    where: and(
      eq(workspaces.slug, slug),
      ne(workspaces.id, workspaceId)
    ),
  })
  if (existing) {
    throw new ConflictError("Workspace slug is already taken.")
  }

  await db
    .update(workspaces)
    .set({ name: trimmed, slug })
    .where(eq(workspaces.id, workspaceId))

  revalidatePath("/workspace")
})

export const createWorkspace = safeAction(async (data: unknown) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const parsed = createWorkspaceSchema.safeParse(data)
  if (!parsed.success) {
    const errorMsg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
    throw new ValidationError(errorMsg)
  }

  const { name, slug } = parsed.data

  const existing = await db.query.workspaces.findFirst({
    where: eq(workspaces.slug, slug),
  })
  if (existing) throw new ConflictError("Slug already taken")

  const inviteToken = randomBytes(16).toString("hex")

  let workspace;
  try {
    [workspace] = await db
      .insert(workspaces)
      .values({
        name,
        slug,
        inviteToken,
        trialEndsAt: addDays(new Date(), TRIAL.durationDays),
      })
      .returning()
  } catch (error: unknown) {
    const pgError = error as { code?: string; message?: string }
    if (pgError.code === "23505" || pgError.message?.includes("unique constraint") || pgError.message?.includes("workspaces_slug_unique")) {
      throw new ConflictError("Slug already taken")
    }
    throw error
  }

  if (!workspace?.id) throw new ValidationError("Failed to create workspace")

  await db.insert(workspaceMembers).values({
    workspaceId: workspace.id,
    userId: session.user.id,
    role: "primary_owner",
  })

  await invalidateWorkspaceMemberCache(workspace.id, session.user.id)

  revalidatePath("/dashboard")
  return {
    inviteLink: `${APP_URL}/join/${workspace.slug}?t=${workspace.inviteToken}`,
  }
})

export const removeMember = safeAction(async (workspaceId: string, userId: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  if (userId === guard.data.userId) {
    throw new ValidationError("Cannot remove yourself")
  }

  // Fetch the target member's role to check permissions
  const targetMember = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, userId)
    ),
  })

  if (!targetMember) {
    throw new ValidationError("Member not found in workspace")
  }

  // A co_owner cannot remove the primary_owner or other co_owners.
  if (guard.data.role === "co_owner") {
    if (targetMember.role === "primary_owner" || targetMember.role === "co_owner") {
      throw new ForbiddenError("Co-owners cannot remove the primary owner or other co-owners.")
    }
  }

  await db
    .delete(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )

  await invalidateWorkspaceMemberCache(workspaceId, userId)

  revalidatePath("/team/members")
  revalidatePath("/team/overview")
})

export const rotateInviteToken = safeAction(async (workspaceId: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  const inviteToken = randomBytes(16).toString("hex")

  await db
    .update(workspaces)
    .set({ inviteToken, updatedAt: new Date() })
    .where(eq(workspaces.id, workspaceId))

  revalidatePath("/workspace")
  return { inviteToken }
})

export const sendWorkspaceDeleteCode = safeAction(async (workspaceId: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  // SEC-14: Rate limit OTP sending to at most 5 attempts per hour per user
  await rateLimitByKey(`otp:send:${guard.data.userId}`, 5, 3600)

  const session = await getSession()
  if (!session?.user?.email) throw new AuthError("Not authenticated.")

  const email = session.user.email

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })

  if (!workspace) throw new ValidationError("Workspace not found.")

  // Generate cryptographically secure 6-digit numeric OTP code
  const code = await createSecureToken(email, "workspace-delete", {
    isNumeric: true,
    expiresInMinutes: 15,
  })

  // Send verification code email
  after(async () => {
    await sendEmail({
      to: email,
      subject: `Delete Workspace - ${workspace.name}`,
      html: buildOtpEmailTemplate(
        "Authorize Workspace Deletion",
        `You requested to delete the workspace <strong>${workspace.name}</strong>. Use the secure 6-digit verification code below to authorize this deletion.`,
        code,
        15,
        "If you did not request this, your workspace is safe. You can safely ignore this email."
      ),
    })
  })

  return { success: true }
})

export const deleteWorkspace = safeAction(async (workspaceId: string, typedName: string, code: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  // SEC-06: Rate limit OTP verification attempts to at most 10 per hour per user
  await rateLimitByKey(`otp:verify:${guard.data.userId}`, 10, 3600)

  const session = await getSession()
  if (!session?.user?.email) throw new AuthError("Not authenticated.")

  const email = session.user.email

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })

  if (!workspace) throw new ValidationError("Workspace not found.")

  // 1. Verify typed workspace name
  if (typedName.trim() !== workspace.name) {
    throw new ValidationError("Workspace name does not match.")
  }

  // 2. Verify OTP code within the namespace
  const otpVerification = await validateSecureToken(email, code, "workspace-delete")
  if (!otpVerification.success) {
    throw new ValidationError(otpVerification.error || "Invalid or expired verification code.")
  }

  // 3. Fetch all members first before cascade deletion removes them
  const members = await db
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId))

  // 4. Delete workspace row (drizzle cascades deletion on dependent tables!)
  await db
    .delete(workspaces)
    .where(eq(workspaces.id, workspaceId))

  // 5. Invalidate auth cache for ALL members in parallel!
  await Promise.all(
    members.map((m) => invalidateWorkspaceMemberCache(workspaceId, m.userId))
  )

  revalidatePath("/dashboard")
  return { success: true }
})

export const leaveWorkspace = safeAction(async (workspaceId: string) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError("Not authenticated.")

  const userId = session.user.id

  // Verify membership
  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, userId)
    ),
  })

  if (!membership) {
    throw new ValidationError("You are not a member of this workspace.")
  }

  if (membership.role === "primary_owner") {
    throw new ValidationError("Primary owners cannot leave a workspace. Please delete the workspace or transfer ownership first.")
  }

  // Delete the user's membership row
  await db
    .delete(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )

  // Invalidate cache
  await invalidateWorkspaceMemberCache(workspaceId, userId)

  // Find if they belong to another workspace
  const nextMembership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId)
  })

  if (nextMembership) {
    const nextWorkspace = await db.query.workspaces.findFirst({
      where: eq(workspaces.id, nextMembership.workspaceId)
    })
    revalidatePath("/dashboard")
    return { nextWorkspaceId: nextMembership.workspaceId, nextWorkspaceSlug: nextWorkspace?.slug ?? null }
  }

  revalidatePath("/dashboard")
  return { nextWorkspaceId: null, nextWorkspaceSlug: null }
})
