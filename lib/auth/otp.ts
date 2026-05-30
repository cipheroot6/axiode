import { db } from "@/lib/db"
import { verificationTokens } from "@/lib/db/schema"
import { and, eq } from "drizzle-orm"
import crypto from "crypto"

export type TokenPurpose = "email-verify" | "workspace-delete"

/**
 * Generates a cryptographically secure numeric OTP or a hex token,
 * stores it in the database with namespace isolation, and returns it.
 */
export async function createSecureToken(
  identifier: string,
  purpose: TokenPurpose,
  options: {
    isNumeric?: boolean
    expiresInMinutes?: number
  } = {}
): Promise<string> {
  const { isNumeric = false, expiresInMinutes = 15 } = options

  // Generate cryptographically secure token
  let token: string
  if (isNumeric) {
    // 6-digit secure random numeric OTP (100000 to 999999)
    token = crypto.randomInt(100000, 1000000).toString()
  } else {
    // 32-byte secure random hex token
    token = crypto.randomBytes(32).toString("hex")
  }

  const expires = new Date(Date.now() + expiresInMinutes * 60 * 1000)

  // Clean up any existing tokens of the SAME purpose for this identifier
  await db
    .delete(verificationTokens)
    .where(
      and(
        eq(verificationTokens.identifier, identifier),
        eq(verificationTokens.purpose, purpose)
      )
    )

  // Insert the new secure token
  await db.insert(verificationTokens).values({
    identifier,
    token,
    purpose,
    expires,
  })

  return token
}

/**
 * Validates a secure token/OTP within its specific namespace.
 * Cleans up/deletes the token upon successful validation.
 */
export async function validateSecureToken(
  identifier: string,
  token: string,
  purpose: TokenPurpose
): Promise<{ success: boolean; error?: string }> {
  const trimmed = token.trim()
  if (!trimmed) {
    return { success: false, error: "Verification code is required." }
  }

  const [stored] = await db
    .select()
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.identifier, identifier),
        eq(verificationTokens.token, trimmed),
        eq(verificationTokens.purpose, purpose)
      )
    )
    .limit(1)

  if (!stored) {
    return { success: false, error: "Invalid verification token." }
  }

  // Check expiration
  if (new Date() > stored.expires) {
    await db
      .delete(verificationTokens)
      .where(
        and(
          eq(verificationTokens.identifier, identifier),
          eq(verificationTokens.token, trimmed),
          eq(verificationTokens.purpose, purpose)
        )
      )
    return { success: false, error: "Verification token has expired. Please request a new one." }
  }

  // Clean up used token
  await db
    .delete(verificationTokens)
    .where(
      and(
        eq(verificationTokens.identifier, stored.identifier),
        eq(verificationTokens.token, stored.token),
        eq(verificationTokens.purpose, purpose)
      )
    )

  return { success: true }
}
