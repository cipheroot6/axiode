import { NextRequest, NextResponse } from "next/server"
import { extractApiKeyFromRequest, validateApiKey } from "@/lib/auth/api-keys"
import { normalizeHeartbeat, processHeartbeat } from "@/lib/services/heartbeat"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, ValidationError, AppError } from "@/lib/errors"
import { rateLimitByKey, checkPayloadSize } from "@/lib/rate-limit"

export async function POST(req: NextRequest) {
  try {
    // Check payload size before reading the body (rejects oversized payloads early)
    checkPayloadSize(req.headers.get("content-length"))

    const rawKey = extractApiKeyFromRequest(req)
    if (!rawKey) {
      throw new AuthError("Missing or invalid authorization scheme.")
    }

    const apiKey = await validateApiKey(rawKey)
    if (!apiKey) {
      throw new AuthError("Invalid API key.")
    }

    // Token-based rate limiting — per-key, not per-IP
    // Uses keyHash so revoked keys stop consuming budget immediately
    await rateLimitByKey(`apikey:${apiKey.keyHash}`)

    let body: unknown
    try {
      body = await req.json()
    } catch {
      throw new ValidationError("Invalid JSON payload.")
    }

    const rawHeartbeats = Array.isArray(body) ? body : [body]
    const heartbeats = rawHeartbeats.map(normalizeHeartbeat)

    await Promise.all(
      heartbeats.map((hb) => processHeartbeat(hb, apiKey.userId))
    )

    return NextResponse.json({ ok: true })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}
