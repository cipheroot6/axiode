"use server"

import { db } from "@/lib/db"
import { workspaces, workspaceMembers, verificationTokens } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createWorkspaceSchema } from "@/lib/validations/workspace"
import { eq, and, ne } from "drizzle-orm"
import { requireWorkspaceRole, invalidateWorkspaceMemberCache } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { randomBytes } from "crypto"
import { addDays, addMinutes } from "date-fns"
import { sendEmail } from "@/lib/email/client"
import { APP_URL, TRIAL } from "@/lib/constants"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, ForbiddenError, ConflictError } from "@/lib/errors"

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

  const session = await getSession()
  if (!session?.user?.email) throw new AuthError("Not authenticated.")

  const email = session.user.email

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })

  if (!workspace) throw new ValidationError("Workspace not found.")

  // Generate a random 6-digit numeric OTP code
  const code = Math.floor(100000 + Math.random() * 900000).toString()
  const expires = addMinutes(new Date(), 15) // expires in 15 minutes

  // Clean up any existing tokens for this email
  await db
    .delete(verificationTokens)
    .where(eq(verificationTokens.identifier, email))

  // Store verification token in db
  await db
    .insert(verificationTokens)
    .values({
      identifier: email,
      token: code,
      expires,
    })

  // Send verification code email
  await sendEmail({
    to: email,
    subject: `Axiode Security - Delete Workspace: ${workspace.name}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 32px; background-color: #0a0a0b; color: #fafafa; border-radius: 16px; border: 1px solid #27272a;">
        <h2 style="color: #ef4444; font-size: 22px; font-weight: 800; margin-bottom: 16px; letter-spacing: -0.025em;">Verify Workspace Deletion Request</h2>
        <p style="color: #a1a1aa; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">You have requested to permanently delete your Axiode workspace <strong>"${workspace.name}"</strong>. This action is extremely destructive and will delete all workspace members, project records, settings, and session logs forever.</p>
        <p style="color: #a1a1aa; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">Please use the secure 6-digit verification code below to authorize this deletion request:</p>
        
        <div style="text-align: center; margin: 32px 0;">
          <span style="display: inline-block; font-family: monospace; font-size: 36px; font-weight: 800; letter-spacing: 0.1em; color: #ef4444; padding: 12px 28px; border-radius: 12px; background-color: #141416; border: 1px solid #27272a; text-shadow: 0 0 10px rgba(239, 68, 68, 0.1);">${code}</span>
        </div>
        
        <p style="color: #71717a; font-size: 13px; line-height: 1.5; margin-bottom: 24px;">This code will expire in <strong>15 minutes</strong>. If you did not initiate this workspace deletion, please secure your Axiode account settings immediately.</p>
        <hr style="border: 0; border-top: 1px solid #27272a; margin-bottom: 20px;" />
        <p style="color: #52525b; font-size: 12px; text-align: center; margin: 0;">Axiode Security Alerts</p>
      </div>
    `,
  })

  return { success: true }
})

export const deleteWorkspace = safeAction(async (workspaceId: string, typedName: string, code: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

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

  // 2. Verify OTP code
  const trimmedCode = code.trim()
  if (!trimmedCode) {
    throw new ValidationError("Verification code is required.")
  }

  const [storedToken] = await db
    .select()
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.identifier, email),
        eq(verificationTokens.token, trimmedCode)
      )
    )
    .limit(1)

  if (!storedToken) {
    throw new ValidationError("Invalid or expired verification code.")
  }

  if (new Date() > storedToken.expires) {
    await db
      .delete(verificationTokens)
      .where(
        and(
          eq(verificationTokens.identifier, email),
          eq(verificationTokens.token, trimmedCode)
        )
      )
    throw new ValidationError("Verification code has expired. Please request a new one.")
  }

  // Clean up used OTP code
  await db
    .delete(verificationTokens)
    .where(
      and(
        eq(verificationTokens.identifier, email),
        eq(verificationTokens.token, trimmedCode)
      )
    )

  // 3. Delete workspace row (drizzle cascades deletion on dependent tables!)
  await db
    .delete(workspaces)
    .where(eq(workspaces.id, workspaceId))

  // Invalidate cache for the current user
  await invalidateWorkspaceMemberCache(workspaceId, session.user.id)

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
