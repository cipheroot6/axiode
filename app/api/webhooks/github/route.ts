import { NextResponse } from "next/server"
import crypto from "crypto"

export async function POST(request: Request) {
  const body = await request.text()
  const signature = request.headers.get("x-hub-signature-256")
  const event = request.headers.get("x-github-event")

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 401 })
  }

  const secret = process.env.GITHUB_WEBHOOK_SECRET
  if (!secret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 })
  }

  const expectedSig = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex")

  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
  }

  // Parse and handle the event
  const payload = JSON.parse(body)
  
  console.log(`GitHub webhook received: ${event} for repo ${payload?.repository?.full_name}`)

  return NextResponse.json({ received: true, event })
}
