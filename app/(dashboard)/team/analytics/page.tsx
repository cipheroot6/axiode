export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, codingSessions, users } from "@/lib/db/schema"
import { eq, sql } from "drizzle-orm"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatDuration } from "@/lib/utils"

async function getTeamStats(workspaceId: string) {
  const [totalResult, memberStats] = await Promise.all([
    db
      .select({
        totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`,
        totalSessions: sql<number>`COUNT(*)`,
        activeDevs: sql<number>`COUNT(DISTINCT ${codingSessions.userId})`,
      })
      .from(codingSessions)
      .where(eq(codingSessions.workspaceId, workspaceId)),
    db
      .select({
        userId: codingSessions.userId,
        userName: users.name,
        userEmail: users.email,
        totalSeconds: sql<number>`COALESCE(SUM(${codingSessions.durationSeconds}), 0)`,
        sessionCount: sql<number>`COUNT(*)`,
      })
      .from(codingSessions)
      .innerJoin(users, eq(codingSessions.userId, users.id))
      .where(eq(codingSessions.workspaceId, workspaceId))
      .groupBy(codingSessions.userId, users.name, users.email)
      .orderBy(sql`COALESCE(SUM(${codingSessions.durationSeconds}), 0) DESC`),
  ])

  return {
    totalSeconds: Number(totalResult[0]?.totalSeconds ?? 0),
    totalSessions: Number(totalResult[0]?.totalSessions ?? 0),
    activeDevs: Number(totalResult[0]?.activeDevs ?? 0),
    memberStats,
  }
}

export default async function TeamAnalyticsPage() {
  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })
  if (!membership) redirect("/onboarding")

  const stats = await getTeamStats(membership.workspaceId)

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Team Analytics</h1>
        <p className="text-muted-foreground mt-1">
          Aggregated coding activity across your workspace.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Total Coding Time</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{formatDuration(stats.totalSeconds)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Total Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.totalSessions}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Active Developers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.activeDevs}</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Per-Member Breakdown</h2>
        {stats.memberStats.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">
            No coding sessions recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {stats.memberStats.map((ms) => {
              const pct = stats.totalSeconds > 0
                ? ((Number(ms.totalSeconds) / stats.totalSeconds) * 100).toFixed(1)
                : "0"

              return (
                <div
                  key={ms.userId}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 transition-all hover:border-white/[0.12]"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="font-medium">{ms.userName ?? "Unnamed"}</p>
                      <p className="text-sm text-muted-foreground">{ms.userEmail}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatDuration(Number(ms.totalSeconds))}</p>
                      <p className="text-xs text-muted-foreground">{ms.sessionCount} sessions</p>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-white transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{pct}% of total</p>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
