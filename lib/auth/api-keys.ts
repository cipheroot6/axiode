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

  db.update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, key.id))
    .then()
    .catch(() => {})

  return key
}
