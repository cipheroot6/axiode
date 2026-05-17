import { db } from "@/lib/db"
import { apiKeys } from "@/lib/db/schema"
import { createHash } from "crypto"
import { eq } from "drizzle-orm"
import type { ApiKey } from "@/types/db"

function hashKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex")
}

export async function validateApiKey(rawKey: string): Promise<ApiKey | null> {
  const keyHash = hashKey(rawKey)

  const key = await db.query.apiKeys.findFirst({
    where: eq(apiKeys.keyHash, keyHash),
  })

  if (!key) return null

  try {
    await db
      .update(apiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiKeys.id, key.id))
  } catch (err) {
    console.error("Failed to update API key lastUsedAt:", err)
  }

  return key
}
