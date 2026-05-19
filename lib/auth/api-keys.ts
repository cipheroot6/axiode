import { db } from "@/lib/db"
import { apiKeys } from "@/lib/db/schema"
import { createHash } from "crypto"
import { eq } from "drizzle-orm"
import type { ApiKey } from "@/types/db"
import { redis } from "@/lib/upstash/redis"

function hashKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex")
}

export async function validateApiKey(rawKey: string): Promise<ApiKey | null> {
  const keyHash = hashKey(rawKey)
  const cacheKey = `devpulse:apikey:${keyHash}`

  // 1. Try checking the cache
  try {
    const cached = await redis.get<ApiKey>(cacheKey)
    if (cached) return cached
  } catch (err) {
    console.error("Failed to read API key cache, falling back to database:", err)
  }

  // 2. Cache miss: check database
  const key = await db.query.apiKeys.findFirst({
    where: eq(apiKeys.keyHash, keyHash),
  })

  if (!key) return null

  // 3. Populate cache (TTL: 24 hours)
  try {
    await redis.set(cacheKey, key, { ex: 86400 })
  } catch (err) {
    console.error("Failed to write API key to cache:", err)
  }

  const now = new Date()
  if (!key.lastUsedAt || now.getTime() - new Date(key.lastUsedAt).getTime() > 5 * 60 * 1000) {
    db.update(apiKeys)
      .set({ lastUsedAt: now })
      .where(eq(apiKeys.id, key.id))
      .catch((err) => {
        console.error("Failed to update API key lastUsedAt in background:", err)
      })
  }

  return key
}
