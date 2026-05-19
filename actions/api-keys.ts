"use server"

import { db } from "@/lib/db"
import { apiKeys } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createHash, randomBytes } from "crypto"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError } from "@/lib/errors"

function hashKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex")
}

export const generateApiKey = safeAction(async (name: string) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  if (typeof name !== "string") {
    throw new ValidationError("Name is required and must be a string.")
  }
  const trimmedName = name.trim()
  if (!trimmedName) {
    throw new ValidationError("Name is required.")
  }
  if (trimmedName.length > 100) {
    throw new ValidationError("Name must be 100 characters or less.")
  }

  const rawKey = `dp_${randomBytes(32).toString("hex")}`
  const keyHash = hashKey(rawKey)

  await db.insert(apiKeys).values({
    userId: session.user.id,
    name: trimmedName,
    keyHash,
  })

  revalidatePath("/settings")
  return { rawKey }
})

export const revokeApiKey = safeAction(async (keyId: string) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const parsed = z.string().uuid().safeParse(keyId)
  if (!parsed.success) throw new ValidationError("Invalid key ID format")

  await db
    .delete(apiKeys)
    .where(and(eq(apiKeys.id, keyId), eq(apiKeys.userId, session.user.id)))

  revalidatePath("/settings")
})
