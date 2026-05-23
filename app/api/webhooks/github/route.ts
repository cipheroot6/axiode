import { NextResponse } from "next/server"
import crypto from "crypto"
import { db } from "@/lib/db"
import { githubConnections, githubEvents, workspaceMembers } from "@/lib/db/schema"
import { qstash } from "@/lib/upstash/qstash"
import { eq } from "drizzle-orm"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, ValidationError, AppError } from "@/lib/errors"

export async function POST(request: Request) {
  try {
    const body = await request.text()
    const signature = request.headers.get("x-hub-signature-256")
    const event = request.headers.get("x-github-event")

    if (!signature) {
      throw new AuthError("Missing signature")
    }

    const secret = process.env.GITHUB_WEBHOOK_SECRET
    if (!secret) {
      throw new ValidationError("Webhook not configured")
    }

    const expectedSig = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex")

    const sigBuffer = Buffer.from(signature, "utf-8")
    const expectedBuffer = Buffer.from(expectedSig, "utf-8")

    if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      throw new AuthError("Invalid signature")
    }

    const payload = JSON.parse(body)

    let eventType: "push" | "pull_request" | "review" | null = null
    if (event === "push") eventType = "push"
    else if (event === "pull_request") eventType = "pull_request"
    else if (event === "pull_request_review") eventType = "review"

    if (!eventType) {
      return NextResponse.json({ received: true, skipped: "unknown event" })
    }

    const repo = payload.repository?.full_name
    if (!repo) {
      return NextResponse.json({ received: true, skipped: "no repository" })
    }

    let sha: string | null = null
    let message: string | null = null
    let occurredAt: Date

    if (eventType === "push") {
      sha = payload.after ?? null
      message = payload.head_commit?.message?.slice(0, 200) ?? null
      occurredAt = payload.head_commit?.timestamp
        ? new Date(payload.head_commit.timestamp)
        : new Date()
    } else if (eventType === "pull_request") {
      sha = payload.pull_request?.head?.sha ?? null
      message = payload.pull_request?.title?.slice(0, 200) ?? null
      occurredAt = payload.pull_request?.updated_at
        ? new Date(payload.pull_request.updated_at)
        : new Date()
    } else {
      sha = payload.review?.commit_id ?? null
      message = null
      occurredAt = payload.review?.submitted_at
        ? new Date(payload.review.submitted_at)
        : new Date()
    }

    const language = payload.repository?.language ?? null

    const connection = await db.query.githubConnections.findFirst({
      where: eq(githubConnections.githubUserId, String(payload.sender.id)),
    })

    if (!connection) {
      return NextResponse.json({ received: true, skipped: "no connection" })
    }

    const membership = await db.query.workspaceMembers.findFirst({
      where: eq(workspaceMembers.userId, connection.userId),
    })

    if (!membership) {
      return NextResponse.json({ received: true, skipped: "no workspace" })
    }

    await db.insert(githubEvents).values({
      userId: connection.userId,
      workspaceId: membership.workspaceId,
      repo,
      eventType,
      language,
      sha,
      message,
      occurredAt,
    }).onConflictDoNothing()

    await qstash.publishJSON({
      url: `${process.env.NEXT_PUBLIC_APP_URL || "https://axiode.vercel.app"}/api/worker/github-sync`,
      body: { userId: connection.userId },
    })

    return NextResponse.json({ received: true, event })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}
