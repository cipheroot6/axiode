import { NextResponse } from "next/server"
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs"
import { db } from "@/lib/db"
import { workspaces, codingSessions } from "@/lib/db/schema"
import { qstash } from "@/lib/upstash/qstash"
import { eq, and, lt, inArray, gt } from "drizzle-orm"
import { subDays } from "date-fns"
import { PLANS } from "@/lib/constants"
import { handleApiError } from "@/lib/safe-action"

const BATCH_SIZE = 1000
// Per-workspace cap: limits how many delete rounds each workspace can consume
// in a single cron run, preventing one very stale workspace from starving others.
const MAX_BATCHES_PER_WORKSPACE = 3
// How many workspaces to process concurrently. Conservative to stay within
// Supabase connection limits (max:1 per function instance × concurrency).
const CONCURRENCY = 3

async function processWorkspace(
  ws: {
    id: string
    plan: string | null
    trialEndsAt: Date | null
    subscriptionStatus: string | null
  },
  today: Date
): Promise<void> {
  // Determine how many days of history this workspace is entitled to
  let historyDays = Infinity

  if (ws.plan) {
    historyDays = PLANS[ws.plan as keyof typeof PLANS].historyDays
  } else {
    // Expired trial with no active subscription → cap at 30 days to prevent
    // unbounded storage accumulation
    const trialOver = ws.trialEndsAt && today >= ws.trialEndsAt
    const notSubscribed = !ws.subscriptionStatus || ws.subscriptionStatus === "canceled"
    if (trialOver && notSubscribed) historyDays = 30
  }

  if (!isFinite(historyDays)) return

  const cutoff = subDays(today, historyDays)
  let batchCount = 0
  let deletedCount = 0

  do {
    if (batchCount >= MAX_BATCHES_PER_WORKSPACE) break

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

    await db
      .delete(codingSessions)
      .where(inArray(codingSessions.id, idsToDelete.map((r) => r.id)))

    deletedCount = idsToDelete.length
    batchCount++
  } while (deletedCount === BATCH_SIZE)
}

async function handler() {
  try {
    const today = new Date()
    const isMonday = today.getDay() === 1
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL!

    // Send weekly report emails on Mondays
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

    // Enforce plan-based data retention
    // Runs daily. Deletes coding_sessions older than each workspace's active plan
    // historyDays limit. Uses a sliding concurrency window (CONCURRENCY = 3) so
    // multiple workspaces can delete in parallel while staying within DB limits.
    const allWorkspaces = await db
      .select({
        id: workspaces.id,
        plan: workspaces.plan,
        trialEndsAt: workspaces.trialEndsAt,
        subscriptionStatus: workspaces.subscriptionStatus,
      })
      .from(workspaces)

    for (let i = 0; i < allWorkspaces.length; i += CONCURRENCY) {
      await Promise.allSettled(
        allWorkspaces.slice(i, i + CONCURRENCY).map((ws) => processWorkspace(ws, today))
      )
    }

    return NextResponse.json({
      ok: true,
      emailsQueued: isMonday ? `yes (${emailsSent} sent)` : "no",
      retentionRan: true,
      workspacesProcessed: allWorkspaces.length,
    })
  } catch (error) {
    return NextResponse.json(handleApiError(error), { status: 500 })
  }
}

export const POST = verifySignatureAppRouter(handler)
