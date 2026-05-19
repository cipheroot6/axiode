import { NextResponse } from "next/server"
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs"
import { db } from "@/lib/db"
import { githubConnections, workspaces, codingSessions, users } from "@/lib/db/schema"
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
  // Runs daily. Deletes coding_sessions older than each plan's historyDays limit.
  // Keeps Neon storage microscopic — protects you from surprise storage bills.
  // Plans with Infinity historyDays (scale, ultra) are skipped entirely.
  const plansWithRetention = (
    Object.entries(PLANS) as [keyof typeof PLANS, { historyDays: number }][]
  ).filter(([, config]) => isFinite(config.historyDays))

  for (const [planKey, config] of plansWithRetention) {
    const cutoff = subDays(today, config.historyDays)

    // Find workspace IDs on this plan
    const affectedWorkspaces = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.plan, planKey))

    if (affectedWorkspaces.length === 0) continue

    const workspaceIds = affectedWorkspaces.map((w) => w.id)

    const BATCH_SIZE = 1000
    let deletedCount = 0
    do {
      const idsToDelete = await db
        .select({ id: codingSessions.id })
        .from(codingSessions)
        .where(
          and(
            inArray(codingSessions.workspaceId, workspaceIds),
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
