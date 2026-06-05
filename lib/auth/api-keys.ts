import { type NextRequest, after } from "next/server"
import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { createHash } from "crypto"
import { eq } from "drizzle-orm"
import type { User } from "@/types/db"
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
      if (colonIdx === -1) {
        return decoded.trim() || null
      }
      const username = decoded.slice(0, colonIdx).trim()
      const password = decoded.slice(colonIdx + 1).trim()
      
      if (password && (password.startsWith('waka_') || password.startsWith('axiode_') || password.length === 36 || password.length === 64)) {
        return password
      }
      return username || password || null
    } catch {
      return null
    }
  }

  return null
}

export async function validateApiKey(rawKey: string): Promise<User | null> {
  let normalizedKey = rawKey;
  if (rawKey.startsWith("waka_")) {
    normalizedKey = "axiode_" + rawKey.slice(5);
  } else if (!rawKey.startsWith("axiode_") && rawKey.length === 36) {
    normalizedKey = "axiode_" + rawKey;
  }
  // We now use the raw normalized key to query the DB directly, as it's no longer hashed
  const cacheKey = `axiode:apikey:${hashKey(normalizedKey)}`

  // 1. Try checking the cache
  try {
    const cached = await redis.get<User & { _userVerifiedAt?: number }>(cacheKey)
    if (cached) {
      const now = new Date()
      const verifiedAt = cached._userVerifiedAt ?? 0
      const needsUserCheck = now.getTime() - verifiedAt > 60 * 60 * 1000 // re-verify once per hour

      if (needsUserCheck) {
        const userExists = await db.query.users.findFirst({
          where: eq(users.id, cached.id),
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
        if (!cached.apiKeyLastUsedAt || now.getTime() - new Date(cached.apiKeyLastUsedAt).getTime() > 5 * 60 * 1000) {
          after(async () => {
            try {
              await db.update(users).set({ apiKeyLastUsedAt: now }).where(eq(users.id, cached.id))
              cached.apiKeyLastUsedAt = now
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
  const user = await db.query.users.findFirst({
    where: eq(users.apiKey, normalizedKey),
  })

  if (!user) return null

  // 3. Populate cache (TTL: 24 hours)
  try {
    await redis.set(cacheKey, user, { ex: 86400 })
  } catch (err) {
    console.error("Failed to write API key to cache:", err)
  }

  const now = new Date()
  if (!user.apiKeyLastUsedAt || now.getTime() - new Date(user.apiKeyLastUsedAt).getTime() > 5 * 60 * 1000) {
    after(async () => {
      try {
        await db
          .update(users)
          .set({ apiKeyLastUsedAt: now })
          .where(eq(users.id, user.id))
      } catch (err) {
        console.error("Failed to update API key lastUsedAt in background:", err)
      }
    })
  }

  return user as User
}
