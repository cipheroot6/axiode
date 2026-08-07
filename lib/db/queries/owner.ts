import { unstable_cache } from "next/cache"
import { db } from "@/lib/db"
import { codingSessions, workspaceMembers, users } from "@/lib/db/schema"
import { eq, and, gte, sql, desc, lt, inArray, SQL, or } from "drizzle-orm"
import { subDays, subMinutes } from "date-fns"
import { isValidTimezone, groupSessions } from "@/lib/utils"

// ─── Team Overview ───────────────────────────────────────────────────────────

async function _getTeamOverview(workspaceId: string, days: number = 7) {
  const since = subDays(new Date(), days)
  const recentThreshold = subDays(new Date(), 1)

  // 1. Get all members (1 query)
  const members = await db
    .select({
      userId: workspaceMembers.userId,
      role: workspaceMembers.role,
      name: users.name,
      image: users.image,
      email: users.email,
      joinedAt: workspaceMembers.createdAt,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(eq(workspaceMembers.workspaceId, workspaceId))

  if (members.length === 0) return []

  const memberIds = members.map((m) => m.userId)

  // Execute batched queries concurrently
  const [statsRows, langRows, projectRows, activeRows] = await Promise.all([
    db
      .select({
        userId: codingSessions.userId,
        totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`,
        sessionCount: sql<number>`COUNT(*)`,
      })
      .from(codingSessions)
      .where(
        and(
          inArray(codingSessions.userId, memberIds),
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(codingSessions.userId),

    db
      .select({
        userId: codingSessions.userId,
        language: codingSessions.language,
        total: sql<number>`SUM(${codingSessions.durationSeconds})`,
      })
      .from(codingSessions)
      .where(
        and(
          inArray(codingSessions.userId, memberIds),
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(codingSessions.userId, codingSessions.language)
      .orderBy(codingSessions.userId, sql`SUM(${codingSessions.durationSeconds}) DESC`),

    db
      .select({
        userId: codingSessions.userId,
        project: codingSessions.project,
        total: sql<number>`SUM(${codingSessions.durationSeconds})`,
      })
      .from(codingSessions)
      .where(
        and(
          inArray(codingSessions.userId, memberIds),
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(codingSessions.userId, codingSessions.project)
      .orderBy(codingSessions.userId, sql`SUM(${codingSessions.durationSeconds}) DESC`),

    db
      .selectDistinct({ userId: codingSessions.userId })
      .from(codingSessions)
      .where(
        and(
          inArray(codingSessions.userId, memberIds),
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, recentThreshold)
        )
      )
  ])

  const statsMap = new Map(statsRows.map((r) => [r.userId, r]))

  // Pick top language per user from the sorted results
  const langMap = new Map<string, string | null>()
  for (const row of langRows) {
    if (!langMap.has(row.userId)) {
      langMap.set(row.userId, row.language)
    }
  }

  // Pick top project per user from the sorted results
  const projectMap = new Map<string, string | null>()
  for (const row of projectRows) {
    if (!projectMap.has(row.userId)) {
      projectMap.set(row.userId, row.project ?? "Untagged")
    }
  }

  const activeSet = new Set(activeRows.map((r) => r.userId))

  // Merge results
  const memberStats = members.map((member) => {
    const stats = statsMap.get(member.userId)
    return {
      ...member,
      totalSeconds: Number(stats?.totalSeconds ?? 0),
      sessionCount: Number(stats?.sessionCount ?? 0),
      topLanguage: langMap.get(member.userId) ?? null,
      topProject: projectMap.get(member.userId) ?? null,
      isActive: activeSet.has(member.userId),
    }
  })

  // Sort: active first, then by hours desc
  return memberStats.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
    return b.totalSeconds - a.totalSeconds
  })
}

// ─── Individual Dev Drilldown ────────────────────────────────────────────────

// Full profile for one dev — same data as the dev sees on their own pages
// but fetched by the owner for any memberId in their workspace
async function _getDevProfile(workspaceId: string, userId: string, days: number, timezone: string = "UTC", sessionsLimit: number = 20) {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)
  const tzExpr = sql.raw(`DATE(started_at AT TIME ZONE '${safeTimezone}')`)

  const [member] = await db
    .select({
      name: users.name,
      image: users.image,
      email: users.email,
      role: workspaceMembers.role,
      joinedAt: workspaceMembers.createdAt,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )

  if (!member) return null

  const [heatmap, languages, projects, recentSessions] = await Promise.all([
    db
      .select({
        date: tzExpr,
        totalSeconds: sql<number>`SUM(${codingSessions.durationSeconds})`,
      })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.userId, userId),
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(tzExpr)
      .orderBy(tzExpr),

    db
      .select({
        language: codingSessions.language,
        totalSeconds: sql<number>`SUM(${codingSessions.durationSeconds})`,
      })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.userId, userId),
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(codingSessions.language)
      .orderBy(sql`SUM(${codingSessions.durationSeconds}) DESC`),

    db
      .select({
        project: codingSessions.project,
        totalSeconds: sql<number>`SUM(${codingSessions.durationSeconds})`,
      })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.userId, userId),
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(codingSessions.project)
      .orderBy(sql`SUM(${codingSessions.durationSeconds}) DESC`),

    db
      .select()
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.userId, userId),
          eq(codingSessions.workspaceId, workspaceId)
        )
      )
      .orderBy(desc(codingSessions.startedAt))
      .limit(sessionsLimit * 2)
      .then(sessions => groupSessions(sessions).slice(0, sessionsLimit)),
  ])

  return {
    member,
    heatmap: heatmap as { date: string; totalSeconds: number }[],
    languages: languages.map((l) => ({ ...l, language: l.language ?? "Unknown" })),
    projects: projects.map((p) => ({ ...p, project: p.project ?? "Untagged" })),
    recentSessions,
  }
}

// ─── Project Command Center ──────────────────────────────────────────────────

// All projects in the workspace with total hours, dev count, and last activity
async function _getProjectSummaries(workspaceId: string, days: number) {
  const since = subDays(new Date(), days)

  const rows = await db
    .select({
      project: codingSessions.project,
      totalSeconds: sql<number>`SUM(${codingSessions.durationSeconds})`,
      devCount: sql<number>`COUNT(DISTINCT ${codingSessions.userId})`,
      sessionCount: sql<number>`COUNT(*)`,
      lastActive: sql<string>`MAX(${codingSessions.endedAt})`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        gte(codingSessions.startedAt, since)
      )
    )
    .groupBy(codingSessions.project)
    .orderBy(sql`SUM(${codingSessions.durationSeconds}) DESC`)

  return rows.map((r) => ({
    ...r,
    project: r.project ?? "Untagged",
    projectSlug: encodeURIComponent(r.project ?? "untagged"),
    totalSeconds: Number(r.totalSeconds),
    devCount: Number(r.devCount),
    sessionCount: Number(r.sessionCount),
  }))
}

// Drilldown for one project — which devs worked on it and when
async function _getProjectDetail(workspaceId: string, project: string, days: number, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), days)
  const tzExpr = sql.raw(`DATE(started_at AT TIME ZONE '${safeTimezone}')`)
  const projectFilter = project === "untagged" ? null : project

  const [devBreakdown, dailyHours] = await Promise.all([
    db
      .select({
        userId: codingSessions.userId,
        name: users.name,
        image: users.image,
        totalSeconds: sql<number>`SUM(${codingSessions.durationSeconds})`,
        sessionCount: sql<number>`COUNT(*)`,
        activeDays: sql<number>`COUNT(DISTINCT ${tzExpr})`,
        lastActive: sql<string>`MAX(${codingSessions.endedAt})`,
      })
      .from(codingSessions)
      .innerJoin(users, eq(users.id, codingSessions.userId))
      .where(
        and(
          eq(codingSessions.workspaceId, workspaceId),
          projectFilter === null
            ? sql`${codingSessions.project} IS NULL`
            : eq(codingSessions.project, projectFilter),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(codingSessions.userId, users.name, users.image)
      .orderBy(sql`SUM(${codingSessions.durationSeconds}) DESC`),

    db
      .select({
        date: tzExpr,
        totalSeconds: sql<number>`SUM(${codingSessions.durationSeconds})`,
      })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.workspaceId, workspaceId),
          projectFilter === null
            ? sql`${codingSessions.project} IS NULL`
            : eq(codingSessions.project, projectFilter),
          gte(codingSessions.startedAt, since)
        )
      )
      .groupBy(tzExpr)
      .orderBy(tzExpr)
  ])

  return {
    project: project === "untagged" ? "Untagged" : project,
    devBreakdown: devBreakdown.map((d) => ({
      ...d,
      totalSeconds: Number(d.totalSeconds),
      sessionCount: Number(d.sessionCount),
    })),
    dailyHours: dailyHours as { date: string; totalSeconds: number }[],
  }
}

// ─── Activity Feed ───────────────────────────────────────────────────────────

// Most recent sessions across the whole team, with optional risk-based filtering.
async function _getActivityFeed(
  workspaceId: string,
  limit = 50,
  filter: "all" | "high-risk" | "off-hours" | "micro" = "all",
  timezone: string = "UTC"
) {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"

  // Determine up-front what the filter actually requires so we skip
  // expensive Intl and per-row computation when filter === "all" (the
  // common case — the /api/feed endpoint never passes a filter).
  const needsOffHours = filter === "off-hours" || filter === "high-risk"
  const needsMicro    = filter === "micro"      || filter === "high-risk"

  const rows = await db
    .select({
      id: codingSessions.id,
      userId: codingSessions.userId,
      name: users.name,
      image: users.image,
      project: codingSessions.project,
      language: codingSessions.language,
      durationSeconds: codingSessions.durationSeconds,
      source: codingSessions.source,
      startedAt: codingSessions.startedAt,
      endedAt: codingSessions.endedAt,
    })
    .from(codingSessions)
    .innerJoin(users, eq(users.id, codingSessions.userId))
    .where(eq(codingSessions.workspaceId, workspaceId))
    .orderBy(desc(codingSessions.startedAt))
    .limit(limit * 3)

  const grouped = groupSessions(rows)
  const MICRO_THRESHOLD = 15 * 60

  // Only construct the Intl formatter when the filter actually requires it —
  // Intl.DateTimeFormat construction is expensive and was previously paid on
  // every cache miss even when filter === "all".
  const offHoursFormatter = needsOffHours
    ? new Intl.DateTimeFormat("en-US", {
        timeZone: safeTimezone,
        hour: "numeric",
        hourCycle: "h23",
        weekday: "short",
      })
    : null

  // Single-pass through formatToParts array instead of two .find() calls.
  const isOffHours = (d: Date): boolean => {
    if (!offHoursFormatter) return false
    try {
      let hour = 0
      let weekday = ""
      for (const p of offHoursFormatter.formatToParts(d)) {
        if (p.type === "hour")    hour    = parseInt(p.value, 10)
        else if (p.type === "weekday") weekday = p.value
      }
      return weekday === "Sat" || weekday === "Sun" || hour < 9 || hour >= 17
    } catch {
      return false
    }
  }

  let processed = grouped.map((session) => {
    const isMicro = needsMicro    ? session.durationSeconds < MICRO_THRESHOLD : false
    const isOff   = needsOffHours ? isOffHours(new Date(session.startedAt))   : false
    return { ...session, isMicro, isOffHours: isOff }
  })

  if (filter === "high-risk") {
    processed = processed.filter((s) => s.isMicro || s.isOffHours)
  } else if (filter === "off-hours") {
    processed = processed.filter((s) => s.isOffHours)
  } else if (filter === "micro") {
    processed = processed.filter((s) => s.isMicro)
  }

  return processed.slice(0, limit).map((r) => ({
    ...r,
    project: r.project ?? "Untagged",
    language: r.language ?? "Unknown",
    isLive: false,
  }))
}

// ─── Billing Insights ────────────────────────────────────────────────────────

// Extends the existing trial insight queries for the permanent ROI screen.
// Shows owners what Axiode caught this week that would have been missed.
//
// is_micro and is_off_hours are now computed inside the SQL CTE so the JS
// side only does simple addition — no Intl.DateTimeFormat, no formatToParts()
// per row, no Date construction per row.
async function _getBillingInsights(workspaceId: string, timezone: string = "UTC") {
  const safeTimezone = isValidTimezone(timezone) ? timezone : "UTC"
  const since = subDays(new Date(), 7)

  const [activeDevsResult, groupedSessionsResult] = await Promise.all([
    db
      .select({
        activeDevs: sql<number>`COUNT(DISTINCT ${codingSessions.userId})`,
      })
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.workspaceId, workspaceId),
          gte(codingSessions.startedAt, since)
        )
      ),

    db.execute<{
      started_at: string | Date
      total_duration_seconds: string | number
      is_micro: boolean
      is_off_hours: boolean
    }>(sql`
      WITH ordered AS (
        SELECT 
          user_id,
          project,
          started_at,
          (started_at + (duration_seconds || ' seconds')::interval) as ended_at,
          duration_seconds
        FROM coding_sessions
        WHERE workspace_id = ${workspaceId} AND started_at >= ${since.toISOString()}
      ),
      max_ends AS (
        SELECT 
          user_id,
          project,
          started_at,
          ended_at,
          duration_seconds,
          MAX(ended_at) OVER (PARTITION BY user_id, project ORDER BY started_at ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) as max_prev_ended_at
        FROM ordered
      ),
      islands AS (
        SELECT 
          user_id,
          project,
          started_at,
          ended_at,
          duration_seconds,
          SUM(CASE WHEN max_prev_ended_at IS NULL OR EXTRACT(EPOCH FROM (started_at - max_prev_ended_at)) > 1800 THEN 1 ELSE 0 END) OVER (PARTITION BY user_id, project ORDER BY started_at) as island_id
        FROM max_ends
      ),
      grouped AS (
        SELECT 
          user_id,
          project,
          island_id,
          MIN(started_at) as started_at,
          SUM(duration_seconds) as total_duration_seconds
        FROM islands
        GROUP BY user_id, project, island_id
      )
      SELECT
        started_at,
        total_duration_seconds,
        (total_duration_seconds < 900) AS is_micro,
        (
          EXTRACT(DOW  FROM started_at AT TIME ZONE ${safeTimezone}) IN (0, 6)
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE ${safeTimezone}) < 9
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE ${safeTimezone}) >= 17
        ) AS is_off_hours
      FROM grouped
    `),
  ])

  const activeDevs = Number(activeDevsResult[0]?.activeDevs ?? 0)
  const sessionCount = groupedSessionsResult.length

  let thisWeek     = 0
  let microCount   = 0
  let microSeconds = 0
  let offHoursCount   = 0
  let offHoursSeconds = 0
  let highRiskSeconds = 0

  // Pure arithmetic — no Intl, no Date construction, no per-row JS timezone math.
  for (const row of groupedSessionsResult) {
    const duration    = Number(row.total_duration_seconds)
    const isMicro     = row.is_micro
    const isOff       = row.is_off_hours

    thisWeek += duration

    if (isMicro) {
      microCount++
      microSeconds += duration
    }
    if (isOff) {
      offHoursCount++
      offHoursSeconds += duration
    }
    if (isMicro || isOff) {
      highRiskSeconds += duration
    }
  }

  return {
    thisWeek: {
      totalSeconds: thisWeek,
      sessionCount,
      activeDevs,
    },
    weekOverWeekChange: null,
    microSessions: {
      count: microCount,
      totalSeconds: microSeconds,
    },
    offHoursWork: {
      count: offHoursCount,
      totalSeconds: offHoursSeconds,
    },
    totalHighRiskSeconds: highRiskSeconds,
  }
}

// ─── Client Report Builder ───────────────────────────────────────────────────

// Fetches session data for a report — filtered by project, date range, and
// optionally specific devs. Same shape as getSessionsForExport but workspace-scoped.
export async function getReportData(
  workspaceId: string,
  project: string | null,   // null = all projects
  from: Date,
  to: Date,
  userIds: string[] | null  // null = all devs
) {
  const conditions: SQL[] = [
    eq(codingSessions.workspaceId, workspaceId),
    gte(codingSessions.startedAt, from),
    sql`${codingSessions.endedAt} <= ${to}`,
  ]

  if (project !== null) {
    conditions.push(
      project === "untagged"
        ? sql`${codingSessions.project} IS NULL`
        : eq(codingSessions.project, project)
    )
  }

  if (userIds !== null && userIds.length > 0) {
    // Cap userIds to a maximum of 100 entries to prevent database exhaustion or query compilation errors
    const cappedUserIds = userIds.slice(0, 100)
    conditions.push(inArray(codingSessions.userId, cappedUserIds))
  }

  const rows = await db
    .select({
      userId: codingSessions.userId,
      devName: users.name,
      project: codingSessions.project,
      language: codingSessions.language,
      durationSeconds: codingSessions.durationSeconds,
      source: codingSessions.source,
      notes: codingSessions.notes,
      startedAt: codingSessions.startedAt,
      endedAt: codingSessions.endedAt,
    })
    .from(codingSessions)
    .innerJoin(users, eq(users.id, codingSessions.userId))
    .where(and(...conditions))
    .orderBy(codingSessions.startedAt)

  return rows.map((r) => ({
    ...r,
    project: r.project ?? "Untagged",
    language: r.language ?? "Unknown",
    notes: r.notes ?? "",
  }))
}

// ─── Cached Exports ───────────────────────────────────────────────────────────
//
// Each function gets its own specific cache tag IN ADDITION to the shared
// 'coding-sessions' tag. This prevents a thundering herd: calling
// revalidateTag('coding-sessions') nukes every workspace's entire cache at once.
// With granular tags you can invalidate e.g. only 'activity-feed' when needed.

export const getTeamOverview    = unstable_cache(_getTeamOverview,    ["getTeamOverview"],    { revalidate: 60, tags: ["coding-sessions", "team-overview"]    })
export const getDevProfile      = unstable_cache(_getDevProfile,      ["getDevProfile"],      { revalidate: 60, tags: ["coding-sessions", "dev-profile"]      })
export const getProjectSummaries= unstable_cache(_getProjectSummaries,["getProjectSummaries"],{ revalidate: 60, tags: ["coding-sessions", "project-summaries"] })
export const getProjectDetail   = unstable_cache(_getProjectDetail,   ["getProjectDetail"],   { revalidate: 60, tags: ["coding-sessions", "project-detail"]   })
export const getActivityFeed    = unstable_cache(_getActivityFeed,    ["getActivityFeed"],    { revalidate: 60, tags: ["coding-sessions", "activity-feed"]    })
export const getBillingInsights = unstable_cache(_getBillingInsights, ["getBillingInsights"], { revalidate: 60, tags: ["coding-sessions", "billing-insights"] })
