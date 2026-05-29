"use server"

import { db } from "@/lib/db"
import { users, workspaceMembers, verificationTokens } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { getSession } from "@/lib/auth/helpers"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError } from "@/lib/errors"
import { randomBytes } from "crypto"
import { addHours, addMinutes } from "date-fns"
import { sendEmail } from "@/lib/email/client"
import { uploadToCloudinary } from "@/lib/cloudinary"
import bcrypt from "bcryptjs"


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
    subject: "Verify your email - Axiode",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 30px; background-color: #09090b; color: #fafafa; border-radius: 16px; border: 1px solid #27272a;">
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-bottom: 16px; letter-spacing: -0.025em;">Verify your Axiode email address</h2>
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

export const uploadAvatar = safeAction(async (formData: FormData) => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  const file = formData.get("file") as File | null
  if (!file || file.size === 0) {
    throw new ValidationError("No file provided.")
  }

  if (!file.type.startsWith("image/")) {
    throw new ValidationError("File must be an image.")
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new ValidationError("Image must be smaller than 5MB.")
  }

  try {
    const imageUrl = await uploadToCloudinary(file)
    await db
      .update(users)
      .set({ image: imageUrl })
      .where(eq(users.id, session.user.id))

    revalidatePath("/settings")
    return { imageUrl }
  } catch (error) {
    console.error("Cloudinary upload action failed:", error)
    throw new ValidationError(error instanceof Error ? error.message : "Failed to upload avatar.")
  }
})

export const syncOAuthAvatar = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  const [dbUser] = await db
    .select({ oauthImage: users.oauthImage })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (!dbUser?.oauthImage) {
    throw new ValidationError("No connected account profile picture found.")
  }

  await db
    .update(users)
    .set({ image: dbUser.oauthImage })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
  return { imageUrl: dbUser.oauthImage }
})

export const sendPasswordSetupVerificationCode = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.id || !session?.user?.email) {
    throw new AuthError("Not authenticated.")
  }

  const email = session.user.email

  // Check if they already have a password set to prevent any abuse
  const [dbUser] = await db
    .select({ password: users.password })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (dbUser?.password) {
    throw new ValidationError("Password is already set. Please verify using your current password instead.")
  }

  // Generate a random 6-digit numeric OTP code
  const code = Math.floor(100000 + Math.random() * 900000).toString()
  const expires = addMinutes(new Date(), 15) // expires in 15 minutes

  // Clean up any existing tokens for this email and token type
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
    subject: "Axiode Security - Password Setup Verification Code",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 32px; background-color: #0a0a0b; color: #fafafa; border-radius: 16px; border: 1px solid #27272a;">
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-bottom: 16px; letter-spacing: -0.025em;">Verify your identity to set a password</h2>
        <p style="color: #a1a1aa; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">Someone requested to set a credentials password for your Axiode account. Use the secure 6-digit verification code below to authorize this request.</p>
        
        <div style="text-align: center; margin: 32px 0;">
          <span style="display: inline-block; font-family: monospace; font-size: 36px; font-weight: 800; letter-spacing: 0.1em; color: #3b82f6; padding: 12px 28px; border-radius: 12px; background-color: #141416; border: 1px solid #27272a; text-shadow: 0 0 10px rgba(59, 130, 246, 0.1);">${code}</span>
        </div>
        
        <p style="color: #71717a; font-size: 13px; line-height: 1.5; margin-bottom: 24px;">This code is highly sensitive and will expire in <strong>15 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
        <hr style="border: 0; border-top: 1px solid #27272a; margin-bottom: 20px;" />
        <p style="color: #52525b; font-size: 12px; text-align: center; margin: 0;">Axiode Security Alerts</p>
      </div>
    `,
  })
})

export const changePassword = safeAction(async (formData: FormData) => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  const currentPassword = formData.get("currentPassword") as string | null
  const verificationCode = (formData.get("verificationCode") as string)?.trim()
  const newPassword = formData.get("newPassword") as string | null
  const confirmPassword = formData.get("confirmPassword") as string | null

  if (!newPassword || !confirmPassword) {
    throw new ValidationError("New password and confirm password are required.")
  }

  if (newPassword.length < 8) {
    throw new ValidationError("New password must be at least 8 characters.")
  }

  if (newPassword !== confirmPassword) {
    throw new ValidationError("New passwords do not match.")
  }

  // Get current user email and password hash from db
  const [dbUser] = await db
    .select({
      email: users.email,
      password: users.password,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (!dbUser) {
    throw new ValidationError("User not found.")
  }

  if (dbUser.password) {
    // If the user has a password set, they MUST verify using currentPassword
    if (!currentPassword) {
      throw new ValidationError("Current password is required.")
    }
    const isValid = await bcrypt.compare(currentPassword, dbUser.password)
    if (!isValid) {
      throw new ValidationError("Incorrect current password.")
    }
  } else {
    // If the user is OAuth-only, they MUST verify using the verificationCode sent to their email
    if (!verificationCode) {
      throw new ValidationError("Identity verification code is required.")
    }

    const [storedToken] = await db
      .select()
      .from(verificationTokens)
      .where(
        and(
          eq(verificationTokens.identifier, dbUser.email),
          eq(verificationTokens.token, verificationCode)
        )
      )
      .limit(1)

    if (!storedToken) {
      throw new ValidationError("Invalid or expired verification code.")
    }

    if (new Date() > storedToken.expires) {
      // Clean up expired token
      await db
        .delete(verificationTokens)
        .where(
          and(
            eq(verificationTokens.identifier, dbUser.email),
            eq(verificationTokens.token, verificationCode)
          )
        )
      throw new ValidationError("Verification code has expired. Please request a new one.")
    }

    // Clean up used token
    await db
      .delete(verificationTokens)
      .where(
        and(
          eq(verificationTokens.identifier, dbUser.email),
          eq(verificationTokens.token, verificationCode)
        )
      )
  }

  // Hash the new password using bcrypt
  const hashedPassword = await bcrypt.hash(newPassword, 12)

  // Update in DB
  await db
    .update(users)
    .set({ password: hashedPassword })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
})

