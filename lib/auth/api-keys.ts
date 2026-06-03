import { type NextRequest, after } from "next/server"
import { db } from "@/lib/db"
import { apiKeys, users } from "@/lib/db/schema"
import { createHash } from "crypto"
import { eq } from "drizzle-orm"
import type { ApiKey } from "@/types/db"
import { redis } from "@/lib/upstash/redis"

export function hashKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex")
}

/**
 * Extract an API key from the Authorization header of a request.
 * Supports both:
 *   Authorization: Bearer <raw_key>
 *   Authorization: Basic <base64(:raw_key)>   (wakatime-cli format — empty username)
 */
export function extractApiKeyFromRequest(req: NextRequest): string | null {
  const header = req.headers.get("authorization")
  if (!header) return null

  if (header.startsWith("Bearer ")) {
    return header.slice(7).trim()
  }

  if (header.startsWith("Basic ")) {
    try {
      const encoded = header.slice(6)
      const decoded = Buffer.from(encoded, "base64").toString("utf-8")
      // Basic format: "username:password" or ":api_key" (wakatime-cli sends empty username)
      const colonIdx = decoded.indexOf(":")
      return decoded.slice(colonIdx + 1).trim() || null
    } catch {
      return null
    }
  }

  return null
}

export async function validateApiKey(rawKey: string): Promise<ApiKey | null> {
  const normalizedKey = rawKey.startsWith("waka_")
    ? "axiode_" + rawKey.slice(5)
    : rawKey;
  const keyHash = hashKey(normalizedKey)
  const cacheKey = `axiode:apikey:${keyHash}`

  // 1. Try checking the cache
  try {
    const cached = await redis.get<ApiKey & { _userVerifiedAt?: number }>(cacheKey)
    if (cached) {
      const now = new Date()
      const verifiedAt = cached._userVerifiedAt ?? 0
      const needsUserCheck = now.getTime() - verifiedAt > 60 * 60 * 1000 // re-verify once per hour

      if (needsUserCheck) {
        const userExists = await db.query.users.findFirst({
          where: eq(users.id, cached.userId),
          columns: { id: true },
        })
        if (!userExists) {
          await redis.del(cacheKey).catch(() => null)
          // fall through to DB check below
        } else {
          cached._userVerifiedAt = now.getTime()
          await redis.set(cacheKey, cached, { ex: 86400 }).catch(() => null)
          return cached
        }
      } else {
        // Cache is fresh and user was recently verified — skip DB entirely
        if (!cached.lastUsedAt || now.getTime() - new Date(cached.lastUsedAt).getTime() > 5 * 60 * 1000) {
          after(async () => {
            try {
              await db.update(apiKeys).set({ lastUsedAt: now }).where(eq(apiKeys.id, cached.id))
              cached.lastUsedAt = now
              await redis.set(cacheKey, cached, { ex: 86400 })
            } catch (err) {
              console.error("Failed to update API key lastUsedAt in background:", err)
            }
          })
        }
        return cached
      }
    }
  } catch (err) {
    console.error("Failed to read API key cache, falling back to database:", err)
  }

  // 2. Cache miss: check database
  const key = await db.query.apiKeys.findFirst({
    where: eq(apiKeys.keyHash, keyHash),
  })

  if (!key) return null

  // 3. Populate cache (TTL: 24 hours) + reverse lookup for invalidation
  try {
    await redis.set(cacheKey, key, { ex: 86400 })
    // Store reverse mapping: userId → set of api key cache keys
    // Used to efficiently invalidate all keys for a user without redis.keys() scan
    await redis.sadd(`axiode:userid:${key.userId}:apikey-cache-keys`, cacheKey)
    await redis.expire(`axiode:userid:${key.userId}:apikey-cache-keys`, 86400)
  } catch (err) {
    console.error("Failed to write API key to cache:", err)
  }

  const now = new Date()
  if (!key.lastUsedAt || now.getTime() - new Date(key.lastUsedAt).getTime() > 5 * 60 * 1000) {
    after(async () => {
      try {
        await db
          .update(apiKeys)
          .set({ lastUsedAt: now })
          .where(eq(apiKeys.id, key.id))
      } catch (err) {
        console.error("Failed to update API key lastUsedAt in background:", err)
      }
    })
  }

  return key
}
