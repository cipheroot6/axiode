import { NextRequest, NextResponse } from "next/server"
import { createHmac, timingSafeEqual } from "crypto"
import { db } from "@/lib/db"
import { workspaces } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, AppError } from "@/lib/errors"
import { redis } from "@/lib/upstash/redis"

function verifySignature(rawBody: string, signature: string): boolean {
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET
  if (!secret) return false
  const hmac = createHmac("sha256", secret)
  const digest = hmac.update(rawBody).digest("hex")

  const digestBuffer = Buffer.from(digest, "utf-8")
  const signatureBuffer = Buffer.from(signature, "utf-8")

  if (digestBuffer.length !== signatureBuffer.length) {
    return false
  }

  return timingSafeEqual(digestBuffer, signatureBuffer)
}

function mapStatus(lsStatus?: string): "active" | "trialing" | "past_due" | "canceled" {
  switch (lsStatus) {
    case "active":      return "active"
    case "on_trial":    return "trialing"
    case "past_due":
    case "unpaid":      return "past_due"
    case "cancelled":
    case "expired":     return "canceled"
    default:            return "active"
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    const signature = req.headers.get("x-signature") ?? ""

    if (!verifySignature(rawBody, signature)) {
      throw new AuthError("Invalid signature")
    }

    const event = JSON.parse(rawBody)
    const eventName = event.meta?.event_name
    const customData = event.meta?.custom_data
    const workspaceId = customData?.workspaceId
    const plan = customData?.plan
    const attributes = event.data?.attributes

    // 1. Idempotency check using Upstash Redis memory cache (TTL: 24h)
    const eventId = event.meta?.event_id || event.data?.id || event.meta?.webhook_id
    if (eventId) {
      const idempotencyKey = `lemonsqueezy:event:${eventId}`
      try {
        const isProcessed = await redis.get<string>(idempotencyKey)
        if (isProcessed) {
          console.log(`Bypassing duplicate Lemon Squeezy webhook event: ${eventId}`)
          return NextResponse.json({ received: true })
        }
        await redis.set(idempotencyKey, "processed", { ex: 86400 })
      } catch (redisError) {
        console.error("Failed executing webhook idempotency check:", redisError)
      }
    }

    if (!workspaceId) {
      return NextResponse.json({ received: true })
    }

    switch (eventName) {
      case "subscription_created": {
        await db
          .update(workspaces)
          .set({
            plan: plan ?? "basic",
            lsSubscriptionId: String(event.data?.id),
            lsCustomerId: String(attributes?.customer_id),
            subscriptionStatus: mapStatus(attributes?.status),
            trialEndsAt: null,
          })
          .where(eq(workspaces.id, workspaceId))
        break
      }

      case "subscription_updated": {
        await db
          .update(workspaces)
          .set({ subscriptionStatus: mapStatus(attributes?.status) })
          .where(eq(workspaces.id, workspaceId))
        break
      }

      case "subscription_cancelled":
      case "subscription_expired": {
        await db
          .update(workspaces)
          .set({
            plan: null,
            lsSubscriptionId: null,
            subscriptionStatus: "canceled",
          })
          .where(eq(workspaces.id, workspaceId))
        break
      }
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}
