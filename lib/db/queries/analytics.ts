import { unstable_cache } from "next/cache"
import { db } from "@/lib/db"
import { codingSessions } from "@/lib/db/schema"
import { eq, and, gte, sql } from "drizzle-orm"
import { subDays } from "date-fns"
import { isValidTimezone } from "@/lib/utils"

async function _getActivityHeatmap(userId: string, days: number, timezone: string = "UTC"): Promise<{ date: string; totalSeconds: number }[]> {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)
  const tzExpr = sql.raw(`DATE(started_at AT TIME ZONE '${safeTimezone}')`)

  const sessions = await db
    .select({
      date: tzExpr,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since)
      )
    )
    .groupBy(tzExpr)

  return sessions as { date: string; totalSeconds: number }[]
}

async function _getLanguageBreakdown(userId: string, days: number) {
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

async function _getCodingStreak(userId: string, timezone: string = "UTC"): Promise<number> {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const tzExpr = sql.raw(`DATE(started_at AT TIME ZONE '${safeTimezone}')`)
  const since = subDays(new Date(), 365)

  const sessions = await db
    .select({ date: tzExpr })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, since)
      )
    )
    .groupBy(tzExpr)
    .orderBy(sql`${tzExpr} DESC`)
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

async function _getProjectBreakdown(userId: string, days: number) {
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

async function _getMicroSessions(workspaceId: string, days: number = 7) {
  const MICRO_SESSION_THRESHOLD_SECONDS = 15 * 60
  const since = subDays(new Date(), days)

  const rows = await db
    .select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        gte(codingSessions.startedAt, since),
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

async function _getAICodingStats(userId: string, days: number) {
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

async function _getAITrend(userId: string, days: number, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)
  const tzExpr = sql.raw(`DATE(ended_at AT TIME ZONE '${safeTimezone}')`)

  const rows = await db
    .select({
      date: tzExpr,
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
    .groupBy(tzExpr)
    .orderBy(tzExpr)

  return rows.map((r) => ({
    date: r.date,
    aiLines: Number(r.aiLines),
    humanLines: Number(r.humanLines),
  }))
}

async function _getAgentBreakdown(userId: string, days: number) {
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

async function _getEditorActivity(userId: string, days: number, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)
  const tzExpr = sql.raw(`DATE(ended_at AT TIME ZONE '${safeTimezone}')`)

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
        date: tzExpr,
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
      .groupBy(tzExpr)
      .orderBy(tzExpr),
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

async function _getOffHoursWork(workspaceId: string, timezone: string = "UTC", days: number = 7) {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)

  const rows = await db
    .select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`SUM(duration_seconds)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        gte(codingSessions.startedAt, since),
        sql`(
          EXTRACT(DOW FROM started_at AT TIME ZONE ${safeTimezone}) IN (0, 6)
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE ${safeTimezone}) < 9
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE ${safeTimezone}) >= 17
        )`
      )
    )

  return {
    count: Number(rows[0]?.count ?? 0),
    totalSeconds: Number(rows[0]?.totalSeconds ?? 0),
  }
}

async function _getTrialInsights(workspaceId: string, timezone: string = "UTC", days: number = 7) {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)

  const [micro, offHours, devCountResult] = await Promise.all([
    getMicroSessions(workspaceId, days),
    getOffHoursWork(workspaceId, safeTimezone, days),
    db
      .select({ value: sql<number>`COUNT(DISTINCT user_id)` })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, since)
        )
      ),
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

// --- Cached Exports ---
export const getActivityHeatmap = unstable_cache(_getActivityHeatmap, ['getActivityHeatmap'], { revalidate: 60, tags: ['coding-sessions'] })
export const getLanguageBreakdown = unstable_cache(_getLanguageBreakdown, ['getLanguageBreakdown'], { revalidate: 60, tags: ['coding-sessions'] })
export const getCodingStreak = unstable_cache(_getCodingStreak, ['getCodingStreak'], { revalidate: 60, tags: ['coding-sessions'] })
export const getProjectBreakdown = unstable_cache(_getProjectBreakdown, ['getProjectBreakdown'], { revalidate: 60, tags: ['coding-sessions'] })
export const getMicroSessions = unstable_cache(_getMicroSessions, ['getMicroSessions'], { revalidate: 60, tags: ['coding-sessions'] })
export const getAICodingStats = unstable_cache(_getAICodingStats, ['getAICodingStats'], { revalidate: 60, tags: ['coding-sessions'] })
export const getAITrend = unstable_cache(_getAITrend, ['getAITrend'], { revalidate: 60, tags: ['coding-sessions'] })
export const getAgentBreakdown = unstable_cache(_getAgentBreakdown, ['getAgentBreakdown'], { revalidate: 60, tags: ['coding-sessions'] })
export const getEditorActivity = unstable_cache(_getEditorActivity, ['getEditorActivity'], { revalidate: 60, tags: ['coding-sessions'] })
export const getOffHoursWork = unstable_cache(_getOffHoursWork, ['getOffHoursWork'], { revalidate: 60, tags: ['coding-sessions'] })
export const getTrialInsights = unstable_cache(_getTrialInsights, ['getTrialInsights'], { revalidate: 60, tags: ['coding-sessions'] })
