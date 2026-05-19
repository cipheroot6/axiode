import { db } from "@/lib/db"
import { codingSessions, workspaceMembers, users } from "@/lib/db/schema"
import { eq, and, gte, sql, desc, lt, inArray, SQL } from "drizzle-orm"
import { subDays, subMinutes } from "date-fns"

// ─── Team Overview ───────────────────────────────────────────────────────────

// Returns all workspace members with their hours this week and top language
export async function getTeamOverview(workspaceId: string) {
  const since = subDays(new Date(), 7)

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

  // For each member, get their weekly hours and top language
  const memberStats = await Promise.all(
    members.map(async (member) => {
      const [stats] = await db
        .select({
          totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`,
          sessionCount: sql<number>`COUNT(*)`,
        })
        .from(codingSessions)
        .where(
          and(
            eq(codingSessions.userId, member.userId),
            eq(codingSessions.workspaceId, workspaceId),
            gte(codingSessions.startedAt, since)
          )
        )

      const [topLang] = await db
        .select({
          language: codingSessions.language,
          total: sql<number>`SUM(${codingSessions.durationSeconds})`,
        })
        .from(codingSessions)
        .where(
          and(
            eq(codingSessions.userId, member.userId),
            eq(codingSessions.workspaceId, workspaceId),
            gte(codingSessions.startedAt, since)
          )
        )
        .groupBy(codingSessions.language)
        .orderBy(sql`SUM(${codingSessions.durationSeconds}) DESC`)
        .limit(1)

      // "Active" = has logged a session in the last 24h
      const [recent] = await db
        .select({ id: codingSessions.id })
        .from(codingSessions)
        .where(
          and(
            eq(codingSessions.userId, member.userId),
            eq(codingSessions.workspaceId, workspaceId),
            gte(codingSessions.startedAt, subDays(new Date(), 1))
          )
        )
        .limit(1)

      return {
        ...member,
        totalSeconds: Number(stats?.totalSeconds ?? 0),
        sessionCount: Number(stats?.sessionCount ?? 0),
        topLanguage: topLang?.language ?? null,
        isActive: !!recent,
      }
    })
  )

  // Sort: active first, then by hours desc
  return memberStats.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
    return b.totalSeconds - a.totalSeconds
  })
}

// ─── Individual Dev Drilldown ────────────────────────────────────────────────

// Full profile for one dev — same data as the dev sees on their own pages
// but fetched by the owner for any memberId in their workspace
export async function getDevProfile(workspaceId: string, userId: string, days: number) {
  const since = subDays(new Date(), days)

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

  const heatmap = await db
    .select({
      date: sql<string>`DATE(started_at)`,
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
    .groupBy(sql`DATE(started_at)`)
    .orderBy(sql`DATE(started_at)`)

  const languages = await db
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
    .orderBy(sql`SUM(${codingSessions.durationSeconds}) DESC`)

  const projects = await db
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
    .orderBy(sql`SUM(${codingSessions.durationSeconds}) DESC`)

  const recentSessions = await db
    .select()
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        eq(codingSessions.workspaceId, workspaceId)
      )
    )
    .orderBy(desc(codingSessions.startedAt))
    .limit(20)

  return {
    member,
    heatmap,
    languages: languages.map((l) => ({ ...l, language: l.language ?? "Unknown" })),
    projects: projects.map((p) => ({ ...p, project: p.project ?? "Untagged" })),
    recentSessions,
  }
}

// ─── Project Command Center ──────────────────────────────────────────────────

// All projects in the workspace with total hours, dev count, and last activity
export async function getProjectSummaries(workspaceId: string, days: number) {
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
export async function getProjectDetail(workspaceId: string, project: string, days: number) {
  const since = subDays(new Date(), days)
  const projectFilter = project === "untagged" ? null : project

  const devBreakdown = await db
    .select({
      userId: codingSessions.userId,
      name: users.name,
      image: users.image,
      totalSeconds: sql<number>`SUM(${codingSessions.durationSeconds})`,
      sessionCount: sql<number>`COUNT(*)`,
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
    .orderBy(sql`SUM(${codingSessions.durationSeconds}) DESC`)

  const dailyHours = await db
    .select({
      date: sql<string>`DATE(started_at)`,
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
    .groupBy(sql`DATE(started_at)`)
    .orderBy(sql`DATE(started_at)`)

  return {
    project: project === "untagged" ? "Untagged" : project,
    devBreakdown: devBreakdown.map((d) => ({
      ...d,
      totalSeconds: Number(d.totalSeconds),
      sessionCount: Number(d.sessionCount),
    })),
    dailyHours,
  }
}

// ─── Activity Feed ───────────────────────────────────────────────────────────

// Most recent sessions across the whole team — refreshed on a polling interval
// "Live" feel is simulated via 30-second client-side polling, not websockets
// Heartbeat rows (source=ide) update every 2 minutes so this stays fresh
export async function getActivityFeed(workspaceId: string, limit = 50) {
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
    .orderBy(desc(codingSessions.endedAt))
    .limit(limit)

  // Flag sessions that ended within the last 3 minutes as "live"
  // These are IDE heartbeat sessions still being extended
  const liveThreshold = subMinutes(new Date(), 3)

  return rows.map((r) => ({
    ...r,
    project: r.project ?? "Untagged",
    language: r.language ?? "Unknown",
    isLive: r.source === "ide" && new Date(r.endedAt) > liveThreshold,
  }))
}

// ─── Billing Insights ────────────────────────────────────────────────────────

// Extends the existing trial insight queries for the permanent ROI screen
// Shows owners what DevPulse caught this week that would have been missed
export async function getBillingInsights(workspaceId: string, timezone: string = "UTC") {
  const since = subDays(new Date(), 7)
  const MICRO_THRESHOLD = 15 * 60 // 15 minutes in seconds

  const [totals] = await db
    .select({
      totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`,
      sessionCount: sql<number>`COUNT(*)`,
      activeDevs: sql<number>`COUNT(DISTINCT ${codingSessions.userId})`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        gte(codingSessions.startedAt, since)
      )
    )

  const [microStats] = await db
    .select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        gte(codingSessions.startedAt, since),
        lt(codingSessions.durationSeconds, MICRO_THRESHOLD),
        sql`${codingSessions.durationSeconds} > 0`
      )
    )

  const [offHoursStats] = await db
    .select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        gte(codingSessions.startedAt, since),
        sql`(
          EXTRACT(DOW FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${timezone}) IN (0, 6)
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${timezone}) < 9
          OR EXTRACT(HOUR FROM started_at AT TIME ZONE 'UTC' AT TIME ZONE ${timezone}) >= 17
        )`
      )
    )

  // Week-over-week comparison — same window last week
  const lastWeekSince = subDays(new Date(), 14)
  const lastWeekUntil = subDays(new Date(), 7)

  const [lastWeekTotals] = await db
    .select({
      totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.workspaceId, workspaceId),
        gte(codingSessions.startedAt, lastWeekSince),
        lt(codingSessions.startedAt, lastWeekUntil)
      )
    )

  const thisWeek = Number(totals?.totalSeconds ?? 0)
  const lastWeek = Number(lastWeekTotals?.totalSeconds ?? 0)
  const weekOverWeekChange = lastWeek > 0
    ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100)
    : null

  return {
    thisWeek: {
      totalSeconds: thisWeek,
      sessionCount: Number(totals?.sessionCount ?? 0),
      activeDevs: Number(totals?.activeDevs ?? 0),
    },
    weekOverWeekChange,   // null if no data last week, otherwise % change
    microSessions: {
      count: Number(microStats?.count ?? 0),
      totalSeconds: Number(microStats?.totalSeconds ?? 0),
    },
    offHoursWork: {
      count: Number(offHoursStats?.count ?? 0),
      totalSeconds: Number(offHoursStats?.totalSeconds ?? 0),
    },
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
    conditions.push(inArray(codingSessions.userId, userIds))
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
