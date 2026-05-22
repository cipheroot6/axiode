import { db } from "@/lib/db"
import { codingSessions } from "@/lib/db/schema"
import { eq, and, gte, sql } from "drizzle-orm"
import { subDays } from "date-fns"

export async function getActivityHeatmap(userId: string, days: number) {
  const since = subDays(new Date(), days)

  const sessions = await db
    .select({
      date: sql<string>`DATE(started_at)`,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since)
      )
    )
    .groupBy(sql`DATE(started_at)`)

  return sessions
}

export async function getLanguageBreakdown(userId: string, days: number) {
  const since = subDays(new Date(), days)

  const breakdown = await db
    .select({
      language: codingSessions.language,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since)
      )
    )
    .groupBy(codingSessions.language)
    .orderBy(sql`SUM(duration_seconds) DESC`)

  return breakdown
}

export async function getCodingStreak(userId: string): Promise<number> {
  const sessions = await db
    .select({ date: sql<string>`DATE(started_at)` })
    .from(codingSessions)
    .where(eq(codingSessions.userId, userId))
    .groupBy(sql`DATE(started_at)`)
    .orderBy(sql`DATE(started_at) DESC`)

  if (sessions.length === 0) {
    return 0
  }

  const today = new Date()
  const todayStr = today.toISOString().split("T")[0]
  const yesterdayStr = subDays(today, 1).toISOString().split("T")[0]

  const latestDateStr = sessions[0].date
  if (latestDateStr !== todayStr && latestDateStr !== yesterdayStr) {
    return 0
  }

  // Parse latestDateStr safely into a UTC date to prevent timezone roll-overs
  const [year, month, day] = latestDateStr.split("-").map(Number)
  const latestDate = new Date(Date.UTC(year, month - 1, day))

  let streak = 0
  for (let i = 0; i < sessions.length; i++) {
    const expected = subDays(latestDate, i).toISOString().split("T")[0]
    if (sessions[i].date === expected) {
      streak++
    } else {
      break
    }
  }

  return streak
}

export async function getProjectBreakdown(userId: string, days: number) {
  const since = subDays(new Date(), days)

  const breakdown = await db
    .select({
      project: codingSessions.project,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
      sessionCount: sql<number>`COUNT(*)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since)
      )
    )
    .groupBy(codingSessions.project)
    .orderBy(sql`SUM(duration_seconds) DESC`)

  return breakdown.map((row) => ({
    ...row,
    project: row.project ?? "Untagged",
  }))
}

export async function getSessionsForExport(
  userId: string,
  from: Date,
  to: Date
) {
  return db
    .select({
      project: codingSessions.project,
      language: codingSessions.language,
      durationSeconds: codingSessions.durationSeconds,
      source: codingSessions.source,
      notes: codingSessions.notes,
      startedAt: codingSessions.startedAt,
      endedAt: codingSessions.endedAt,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, from),
        sql`${codingSessions.endedAt} <= ${to}`
      )
    )
    .orderBy(codingSessions.startedAt)
}

export async function getMicroSessions(workspaceId: string) {
  const MICRO_SESSION_THRESHOLD_SECONDS = 15 * 60

  const rows = await db
    .select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        sql`duration_seconds < ${MICRO_SESSION_THRESHOLD_SECONDS}`,
        sql`duration_seconds > 0`
      )
    )

  return {
    count: Number(rows[0]?.count ?? 0),
    totalSeconds: Number(rows[0]?.totalSeconds ?? 0),
  }
}

export async function getOffHoursWork(workspaceId: string, timezone: string = "UTC") {
  const rows = await db
    .select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        sql`(
          EXTRACT(DOW FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${timezone}) IN (0, 6)
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${timezone}) < 9
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${timezone}) >= 17
        )`
      )
    )

  return {
    count: Number(rows[0]?.count ?? 0),
    totalSeconds: Number(rows[0]?.totalSeconds ?? 0),
  }
}

export async function getTrialInsights(workspaceId: string, timezone: string = "UTC") {
  const [micro, offHours, devCountResult] = await Promise.all([
    getMicroSessions(workspaceId),
    getOffHoursWork(workspaceId, timezone),
    db
      .select({ value: sql<number>`COUNT(DISTINCT user_id)` })
      .from(codingSessions)
      .where(eq(codingSessions.workspaceId, workspaceId)),
  ])

  const activeDevCount = Number(devCountResult[0]?.value ?? 0)
  const totalUnloggedSeconds = micro.totalSeconds + offHours.totalSeconds
  const totalUnloggedHours = Math.round(totalUnloggedSeconds / 3600)

  return {
    microSessions: micro,
    offHoursWork: offHours,
    activeDevCount,
    totalUnloggedHours,
  }
}
