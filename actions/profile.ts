"use server"

import { db } from "@/lib/db"
import { users, workspaceMembers, verificationTokens } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { getSession } from "@/lib/auth/helpers"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError } from "@/lib/errors"
import { randomBytes } from "crypto"
import { addHours } from "date-fns"
import { sendEmail } from "@/lib/email/client"

export const updateProfile = safeAction(async (formData: FormData) => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  const name = (formData.get("name") as string)?.trim()

  if (!name) {
    throw new ValidationError("Name is required.")
  }

  if (name.length > 100) {
    throw new ValidationError("Name must be 100 characters or less.")
  }

  await db
    .update(users)
    .set({ name })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
})

export const deleteAccount = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  const userId = session.user.id

  // Check if the user is the primary owner of any workspace to avoid orphaned settings
  const primaryOwnership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.userId, userId),
      eq(workspaceMembers.role, "primary_owner")
    ),
  })

  if (primaryOwnership) {
    throw new ValidationError(
      "You are the primary owner of a workspace. Please transfer ownership or delete the workspace first."
    )
  }

  // Delete user record. All referencing tables will cascade delete automatically!
  await db.delete(users).where(eq(users.id, userId))
})

export const sendVerificationEmailAction = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.email) {
    throw new AuthError("Not authenticated.")
  }

  const email = session.user.email
  const token = randomBytes(32).toString("hex")
  const expires = addHours(new Date(), 24)

  // Clean up any existing tokens for this email
  await db
    .delete(verificationTokens)
    .where(eq(verificationTokens.identifier, email))

  // Store verification token
  await db
    .insert(verificationTokens)
    .values({
      identifier: email,
      token,
      expires,
    })

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  const verifyLink = `${appUrl}/verify-email?token=${token}&email=${encodeURIComponent(email)}`

  await sendEmail({
    to: email,
    subject: "Verify your email - DevPulse",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 30px; background-color: #09090b; color: #fafafa; border-radius: 16px; border: 1px solid #27272a;">
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-bottom: 16px; letter-spacing: -0.025em;">Verify your DevPulse email address</h2>
        <p style="color: #a1a1aa; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">Please click the button below to confirm your email address and verify your workspace administrative access.</p>
        <div style="margin-bottom: 28px;">
          <a href="${verifyLink}" style="display: inline-block; background-color: #3b82f6; color: #ffffff; font-weight: 700; font-size: 15px; padding: 12px 28px; border-radius: 8px; text-decoration: none; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.25);">Verify Email Address</a>
        </div>
        <p style="color: #71717a; font-size: 13px; line-height: 1.5;">If the button doesn't work, copy and paste this link into your browser:<br/>
        <a href="${verifyLink}" style="color: #3b82f6; text-decoration: underline;">${verifyLink}</a></p>
      </div>
    `,
  })
})
