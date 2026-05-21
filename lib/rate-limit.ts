/**
 * Token-based rate limiting using Upstash Redis.
 *
 * Unlike IP-based rate limiting (handled by Arcjet in proxy.ts), this
 * limits by API key hash so that:
 *   - One bad token can't exhaust the global IP budget
 *   - Revoked keys stop consuming rate limit budget immediately
 *   - An entire agency behind one IP doesn't get blocked by one rogue token
 */

import { redis } from "@/lib/upstash/redis"
import { RateLimitError } from "@/lib/errors"

const DEFAULT_MAX_REQUESTS = 60
const DEFAULT_WINDOW_SECONDS = 60

/**
 * Sliding-window-ish rate limiter keyed by a unique identifier.
 *
 * Uses a fixed 1-minute bucket (INCR + EXPIRE) for O(1) atomic checks.
 * The "fixed window" burst-at-boundary trade-off is acceptable here
 * because heartbeat traffic from debounced IDE extensions is naturally
 * sparse and burst-tolerant.
 *
 * @param key - Unique identifier for the rate limit subject (e.g. `apikey:{keyHash}`)
 * @param maxRequests - Max requests allowed in the window (default: 30)
 * @param windowSeconds - Length of the window in seconds (default: 60)
 * @throws {RateLimitError} When the limit is exceeded
 */
export async function rateLimitByKey(
  key: string,
  maxRequests: number = DEFAULT_MAX_REQUESTS,
  windowSeconds: number = DEFAULT_WINDOW_SECONDS,
): Promise<void> {
  const bucket = Math.floor(Date.now() / (windowSeconds * 1000))
  const redisKey = `devpulse:ratelimit:${key}:${bucket}`

  const count = await redis.incr(redisKey)

  // First request in this bucket — set TTL so the key auto-evicts
  if (count === 1) {
    await redis.expire(redisKey, windowSeconds * 2)
  }

  if (count > maxRequests) {
    throw new RateLimitError("Too many requests. Please slow down.")
  }
}

/**
 * Checks the Content-Length header against a maximum payload size.
 * Should be called BEFORE req.json() to avoid allocating memory for
 * oversized payloads.
 *
 * @param contentLength - Value of the content-length header (nullable)
 * @param maxBytes - Maximum allowed payload size in bytes (default: 50_000)
 * @throws {RateLimitError} When payload exceeds the limit
 */
export function checkPayloadSize(
  contentLength: string | null,
  maxBytes: number = 50_000,
): void {
  if (contentLength === null) return // chunked — will be caught by Zod validation

  const size = parseInt(contentLength, 10)
  if (!isNaN(size) && size > maxBytes) {
    throw new RateLimitError(
      `Request body too large (${size} bytes). Maximum allowed: ${maxBytes} bytes.`,
    )
  }
}
