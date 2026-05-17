import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, codingSessions } from "@/lib/db/schema"
import { eq, desc, sql } from "drizzle-orm"
import {
  getActivityHeatmap,
  getLanguageBreakdown,
  getCodingStreak,
} from "@/lib/db/queries/analytics"
import { ActivityHeatmap } from "@/components/charts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { formatDuration, formatDate } from "@/lib/utils"
import { subDays } from "date-fns"

export default async function DashboardPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const [streak, heatmapData, languageBreakdown, recentSessions, totalResult] =
    await Promise.all([
      getCodingStreak(userId),
      getActivityHeatmap(userId, 365),
      getLanguageBreakdown(userId, 30),
      db.query.codingSessions.findMany({
        where: eq(codingSessions.userId, userId),
        orderBy: [desc(codingSessions.startedAt)],
        limit: 10,
      }),
      db
        .select({ count: sql<number>`count(*)` })
        .from(codingSessions)
        .where(eq(codingSessions.userId, userId)),
    ])

  const weekAgo = subDays(new Date(), 7)
  const weeklyTotalSeconds = heatmapData
    .filter((d) => new Date(d.date) >= weekAgo)
    .reduce((sum, d) => sum + Number(d.totalSeconds), 0)

  const topLanguage =
    languageBreakdown.length > 0
      ? languageBreakdown[0].language ?? "N/A"
      : "N/A"

  const totalSessions = Number(totalResult[0]?.count ?? 0)

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Coding Streak</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{streak}</div>
            <p className="text-xs text-muted-foreground">consecutive days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Hours This Week</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {Math.round(weeklyTotalSeconds / 3600)}
            </div>
            <p className="text-xs text-muted-foreground">hours logged</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Top Language</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold truncate">{topLanguage}</div>
            <p className="text-xs text-muted-foreground">last 30 days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{totalSessions}</div>
            <p className="text-xs text-muted-foreground">all time</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityHeatmap data={heatmapData} days={52} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Language</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentSessions.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center text-muted-foreground"
                  >
                    No sessions yet
                  </TableCell>
                </TableRow>
              ) : (
                recentSessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">
                      {s.project ?? "Untagged"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {s.language ?? "Unknown"}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDuration(s.durationSeconds)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(s.startedAt)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
