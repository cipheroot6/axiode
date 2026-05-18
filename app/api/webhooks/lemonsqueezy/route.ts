import { NextRequest, NextResponse } from "next/server"
import { createHmac, timingSafeEqual } from "crypto"
import { db } from "@/lib/db"
import { workspaces } from "@/lib/db/schema"
import { eq } from "drizzle-orm"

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
  const rawBody = await req.text()
  const signature = req.headers.get("x-signature") ?? ""

  if (!verifySignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
  }

  const event = JSON.parse(rawBody)
  const eventName = event.meta?.event_name
  const customData = event.meta?.custom_data
  const workspaceId = customData?.workspaceId
  const plan = customData?.plan
  const attributes = event.data?.attributes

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
}
