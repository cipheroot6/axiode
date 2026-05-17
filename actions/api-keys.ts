"use server"

import { db } from "@/lib/db"
import { apiKeys } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createHash, randomBytes } from "crypto"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"

function hashKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex")
}

export async function generateApiKey(name: string) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  const rawKey = `dp_${randomBytes(32).toString("hex")}`
  const keyHash = hashKey(rawKey)

  await db.insert(apiKeys).values({
    userId: session.user.id,
    name,
    keyHash,
  })

  revalidatePath("/settings")
  return { success: true, rawKey }
}

export async function revokeApiKey(keyId: string) {
  const session = await getSession()
  if (!session?.user?.id) return { error: "Unauthorized" }

  await db
    .delete(apiKeys)
    .where(and(eq(apiKeys.id, keyId), eq(apiKeys.userId, session.user.id)))

  revalidatePath("/settings")
  return { success: true }
}
