import { db } from "@/lib/db"
import { codingSessions } from "@/lib/db/schema"
import { eq, and, gte, sql } from "drizzle-orm"
import { subDays } from "date-fns"
import { isValidTimezone } from "@/lib/utils"

export async function getActivityHeatmap(userId: string, days: number, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)

  const sessions = await db
    .select({
      date: sql<string>`DATE(started_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since)
      )
    )
    .groupBy(sql`DATE(started_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`)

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

export async function getCodingStreak(userId: string, timezone: string = "UTC"): Promise<number> {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const sessions = await db
    .select({ date: sql<string>`DATE(started_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})` })
    .from(codingSessions)
    .where(eq(codingSessions.userId, userId))
    .groupBy(sql`DATE(started_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`)
    .orderBy(sql`DATE(started_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone}) DESC`)
    .limit(365)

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

// ─── AI & Editor Context Queries ───────────────────────────────────────────────

export async function getAICodingStats(userId: string, days: number) {
  const since = subDays(new Date(), days)

  const [stats] = await db
    .select({
      totalAiLines: sql<number>`COALESCE(SUM(ai_line_changes), 0)`,
      totalHumanLines: sql<number>`COALESCE(SUM(human_line_changes), 0)`,
      totalHeartbeats: sql<number>`COUNT(*)`,
      writeHeartbeats: sql<number>`COALESCE(SUM(CASE WHEN is_write THEN 1 ELSE 0 END), 0)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since)
      )
    )

  const [agentRow] = await db
    .select({
      topAgent: codingSessions.agent,
      agentLines: sql<number>`COALESCE(SUM(ai_line_changes + human_line_changes), 0)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since),
        sql`${codingSessions.agent} IS NOT NULL`
      )
    )
    .groupBy(codingSessions.agent)
    .orderBy(sql`SUM(ai_line_changes + human_line_changes) DESC`)
    .limit(1)

  const totalAi = Number(stats?.totalAiLines ?? 0)
  const totalHuman = Number(stats?.totalHumanLines ?? 0)
  const totalLines = totalAi + totalHuman
  const totalHbs = Number(stats?.totalHeartbeats ?? 0)
  const writeHbs = Number(stats?.writeHeartbeats ?? 0)

  return {
    aiRatio: totalLines > 0 ? Math.round((totalAi / totalLines) * 100) : 0,
    humanRatio: totalLines > 0 ? Math.round((totalHuman / totalLines) * 100) : 0,
    topAgent: agentRow?.topAgent ?? null,
    writeRatio: totalHbs > 0 ? Math.round((writeHbs / totalHbs) * 100) : 0,
  }
}

export async function getAITrend(userId: string, days: number, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)

  const rows = await db
    .select({
      date: sql<string>`DATE(ended_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`,
      aiLines: sql<number>`COALESCE(SUM(ai_line_changes), 0)`,
      humanLines: sql<number>`COALESCE(SUM(human_line_changes), 0)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since)
      )
    )
    .groupBy(sql`DATE(ended_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`)
    .orderBy(sql`DATE(ended_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`)

  return rows.map((r) => ({
    date: r.date,
    aiLines: Number(r.aiLines),
    humanLines: Number(r.humanLines),
  }))
}

export async function getAgentBreakdown(userId: string, days: number) {
  const since = subDays(new Date(), days)

  const rows = await db
    .select({
      agent: codingSessions.agent,
      totalLines: sql<number>`COALESCE(SUM(ai_line_changes + human_line_changes), 0)`,
      sessionCount: sql<number>`COUNT(*)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since),
        sql`${codingSessions.agent} IS NOT NULL`
      )
    )
    .groupBy(codingSessions.agent)
    .orderBy(sql`SUM(ai_line_changes + human_line_changes) DESC`)

  return rows.map((r) => ({
    agent: r.agent ?? "Unknown",
    totalLines: Number(r.totalLines),
    sessionCount: Number(r.sessionCount),
  }))
}

export async function getEditorActivity(userId: string, days: number, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)

  const [pluginBreakdown, entityTypeBreakdown, writeRatio] = await Promise.all([
    db
      .select({
        plugin: codingSessions.plugin,
        sessionCount: sql<number>`COUNT(*)`,
      })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.userId, userId),
          gte(codingSessions.startedAt, since),
          sql`${codingSessions.plugin} IS NOT NULL`
        )
      )
      .groupBy(codingSessions.plugin)
      .orderBy(sql`COUNT(*) DESC`),

    db
      .select({
        entityType: codingSessions.entityType,
        sessionCount: sql<number>`COUNT(*)`,
      })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.userId, userId),
          gte(codingSessions.startedAt, since),
          sql`${codingSessions.entityType} IS NOT NULL`
        )
      )
      .groupBy(codingSessions.entityType)
      .orderBy(sql`COUNT(*) DESC`),

    db
      .select({
        date: sql<string>`DATE(ended_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`,
        writeHeartbeats: sql<number>`COALESCE(SUM(CASE WHEN is_write THEN 1 ELSE 0 END), 0)`,
        totalHeartbeats: sql<number>`COUNT(*)`,
      })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.userId, userId),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(sql`DATE(ended_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`)
      .orderBy(sql`DATE(ended_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone})`),
  ])

  return {
    pluginBreakdown: pluginBreakdown.map((r) => ({
      plugin: r.plugin ?? "Unknown",
      sessionCount: Number(r.sessionCount),
    })),
    entityTypeBreakdown: entityTypeBreakdown.map((r) => ({
      entityType: r.entityType ?? "Unknown",
      sessionCount: Number(r.sessionCount),
    })),
    writeRatio: writeRatio.map((r) => ({
      date: r.date,
      writeRatio: Number(r.totalHeartbeats) > 0
        ? Math.round((Number(r.writeHeartbeats) / Number(r.totalHeartbeats)) * 100)
        : 0,
    })),
  }
}

export async function getOffHoursWork(workspaceId: string, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"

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
          EXTRACT(DOW FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone}) IN (0, 6)
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone}) < 9
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${safeTimezone}) >= 17
        )`
      )
    )

  return {
    count: Number(rows[0]?.count ?? 0),
    totalSeconds: Number(rows[0]?.totalSeconds ?? 0),
  }
}

export async function getTrialInsights(workspaceId: string, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"

  const [micro, offHours, devCountResult] = await Promise.all([
    getMicroSessions(workspaceId),
    getOffHoursWork(workspaceId, safeTimezone),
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
