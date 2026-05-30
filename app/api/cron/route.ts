import { NextResponse } from "next/server"
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs"
import { db } from "@/lib/db"
import { githubConnections, workspaces, codingSessions } from "@/lib/db/schema"
import { qstash } from "@/lib/upstash/qstash"
import { eq, and, lt, inArray, gt } from "drizzle-orm"
import { subDays } from "date-fns"
import { PLANS } from "@/lib/constants"

async function handler() {
  const today = new Date()
  const isMonday = today.getDay() === 1
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL!

  // Get all users with active GitHub connections
  const connections = await db.query.githubConnections.findMany({
    where: eq(githubConnections.disconnected, false),
  })

  // Stagger GitHub syncs — one message per user, 2 seconds apart
  // 100 users = spread across ~3.5 minutes. No thundering herd.
  const syncPromises = connections.map((conn, index) =>
    qstash.publishJSON({
      url: `${baseUrl}/api/worker/github-sync`,
      body: { userId: conn.userId },
      delay: index * 2,
    })
  )

  await Promise.allSettled(syncPromises)

  // Fan out weekly report emails on Mondays
  let emailsSent = 0
  if (isMonday) {
    const cutoff = subDays(today, 7)
    const activeUsers = await db
      .selectDistinct({ id: codingSessions.userId })
      .from(codingSessions)
      .where(gt(codingSessions.endedAt, cutoff))

    const emailPromises = activeUsers.map((user, index) =>
      qstash.publishJSON({
        url: `${baseUrl}/api/worker/send-report`,
        body: { userId: user.id },
        delay: index * 1,
      })
    )

    await Promise.allSettled(emailPromises)
    emailsSent = activeUsers.length
  }

  // ── Data retention enforcement ──────────────────────────────────────────────
  // Runs daily. Deletes coding_sessions older than each workspace's active plan historyDays limit.
  // Keeps Neon storage microscopic — protects you from surprise storage bills.
  // We resolve each workspace's retention days dynamically, falling back to a 30-day window
  // for expired trials to block unbounded accumulation, and capping deletions to 10 batches max.
  const allWorkspaces = await db
    .select({
      id: workspaces.id,
      plan: workspaces.plan,
      trialEndsAt: workspaces.trialEndsAt,
      subscriptionStatus: workspaces.subscriptionStatus,
    })
    .from(workspaces)

  const BATCH_SIZE = 1000
  const MAX_BATCHES = 10
  let batchesCount = 0

  for (const ws of allWorkspaces) {
    if (batchesCount >= MAX_BATCHES) break

    // Calculate history limits dynamically
    let historyDays = Infinity
    if (ws.plan) {
      historyDays = PLANS[ws.plan].historyDays
    } else {
      // If the trial has expired and they have no active subscription, restrict history
      // to 30 days to save DB space.
      const trialOver = ws.trialEndsAt && new Date() >= ws.trialEndsAt
      const notSubscribed = !ws.subscriptionStatus || ws.subscriptionStatus === "canceled"
      if (trialOver && notSubscribed) {
        historyDays = 30
      }
    }

    if (!isFinite(historyDays)) continue

    const cutoff = subDays(today, historyDays)
    let deletedCount = 0

    do {
      if (batchesCount >= MAX_BATCHES) break

      const idsToDelete = await db
        .select({ id: codingSessions.id })
        .from(codingSessions)
        .where(
          and(
            eq(codingSessions.workspaceId, ws.id),
            lt(codingSessions.endedAt, cutoff)
          )
        )
        .limit(BATCH_SIZE)

      if (idsToDelete.length === 0) break

      const idList = idsToDelete.map((row) => row.id)
      await db
        .delete(codingSessions)
        .where(inArray(codingSessions.id, idList))

      deletedCount = idList.length
      batchesCount++
    } while (deletedCount === BATCH_SIZE)
  }
  // ────────────────────────────────────────────────────────────────────────────

  return NextResponse.json({
    ok: true,
    githubSyncsQueued: connections.length,
    emailsQueued: isMonday ? `yes (${emailsSent} sent)` : "no",
    retentionRan: true,
  })
}

export const POST = verifySignatureAppRouter(handler)
