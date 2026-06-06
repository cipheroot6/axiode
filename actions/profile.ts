"use server"

import { db } from "@/lib/db"
import { users, workspaceMembers } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { getSession } from "@/lib/auth/helpers"
import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError } from "@/lib/errors"
import { sendEmail } from "@/lib/email/client"
import { buildOtpEmailTemplate, buildLinkEmailTemplate } from "@/lib/email/templates"
import { createSecureToken, validateSecureToken } from "@/lib/auth/otp"
import { rateLimitByKey } from "@/lib/rate-limit"
import { generateCloudinarySignature } from "@/lib/cloudinary"
import { hashPassword, comparePassword } from "@/lib/auth/password"
import { after } from "next/server"


export const updateProfile = safeAction(async (formData: FormData) => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  const name = (formData.get("name") as string)?.trim()
  const timezone = (formData.get("timezone") as string)?.trim()

  if (!name) {
    throw new ValidationError("Name is required.")
  }

  if (name.length > 100) {
    throw new ValidationError("Name must be 100 characters or less.")
  }

  if (timezone) {
    const supportedTimezones = Intl.supportedValuesOf("timeZone")
    if (!supportedTimezones.includes(timezone)) {
      throw new ValidationError("Invalid timezone provided.")
    }
  }

  await db
    .update(users)
    .set({ 
      name,
      ...(timezone ? { timezone } : {})
    })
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

  // Explicitly destroy the server-side session cookies to prevent zombie sessions
  const cookieStore = await cookies()
  cookieStore.delete("authjs.session-token")
  cookieStore.delete("__Secure-authjs.session-token")
})

export const sendVerificationEmailAction = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.email) {
    throw new AuthError("Not authenticated.")
  }

  const email = session.user.email
  
  // SEC-15: Rate limit verification email sending to at most 5 attempts per hour per user
  await rateLimitByKey(`email:verify:send:${session.user.id}`, 5, 3600)

  // Generate cryptographically secure email verification hex token (24-hour expiration)
  const token = await createSecureToken(email, "email-verify", {
    isNumeric: false,
    expiresInMinutes: 1440,
  })

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  const verifyLink = `${appUrl}/verify-email?token=${token}&email=${encodeURIComponent(email)}`

  after(async () => {
    await sendEmail({
      to: email,
      subject: "Verify your email - Axiode",
      html: buildLinkEmailTemplate(
        "Verify your Axiode email address",
        "Please click the button below to confirm your email address and verify your workspace administrative access.",
        "Verify Email Address",
        verifyLink
      ),
    })
  })
})

export const getCloudinarySignatureAction = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  try {
    const signatureData = await generateCloudinarySignature("axiode-profiles")
    return signatureData
  } catch (error) {
    console.error("Failed to generate signature:", error)
    throw new ValidationError("Failed to initialize secure upload.")
  }
})

export const updateAvatarUrl = safeAction(async (imageUrl: string) => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  if (!imageUrl || !imageUrl.startsWith("https://res.cloudinary.com/")) {
    throw new ValidationError("Invalid image URL provided.")
  }

  await db
    .update(users)
    .set({ image: imageUrl })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
  return { imageUrl }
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

  // SEC-14: Rate limit OTP sending to at most 5 attempts per hour per user
  await rateLimitByKey(`otp:send:${session.user.id}`, 5, 3600)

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

  // Generate a cryptographically secure numeric OTP using our secure token manager
  const code = await createSecureToken(email, "email-verify", { isNumeric: true, expiresInMinutes: 15 })

  after(async () => {
    await sendEmail({
      to: email,
      subject: "Axiode Security - Password Setup Verification Code",
      html: buildOtpEmailTemplate(
        "Verify your identity to set a password",
        "Someone requested to set a credentials password for your Axiode account. Use the secure 6-digit verification code below to authorize this request.",
        code,
        15,
        "If you did not request this, you can safely ignore this email."
      ),
    })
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

  // SEC-06: Rate limit password change attempts to at most 10 per hour per user
  await rateLimitByKey(`password:change:${session.user.id}`, 10, 3600)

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
    const isValid = await comparePassword(currentPassword, dbUser.password)
    if (!isValid) {
      throw new ValidationError("Incorrect current password.")
    }
  } else {
    // If the user is OAuth-only, they MUST verify using the verificationCode sent to their email
    if (!verificationCode) {
      throw new ValidationError("Identity verification code is required.")
    }

    const verification = await validateSecureToken(dbUser.email, verificationCode, "email-verify")
    if (!verification.success) {
      throw new ValidationError(verification.error || "Invalid or expired verification code.")
    }
  }

  // Hash the new password using scrypt
  const hashedPassword = await hashPassword(newPassword)

  // Update in DB
  await db
    .update(users)
    .set({ password: hashedPassword })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
})

