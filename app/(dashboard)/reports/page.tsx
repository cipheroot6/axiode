export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, codingSessions } from "@/lib/db/schema"
import { eq, and, gte, sql } from "drizzle-orm"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatDuration, formatDate } from "@/lib/utils"
import { subDays } from "date-fns"

function formatWeekLabel(weekStart: string): string {
  const start = new Date(weekStart)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  return `${formatDate(start)} \u2013 ${formatDate(end)}`
}

export default async function ReportsPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const twelveWeeksAgo = subDays(new Date(), 84)

  const weeklyReports = await db
    .select({
      weekStart: sql<string>`DATE_TRUNC('week', ${codingSessions.startedAt})`,
      totalSeconds: sql<number>`SUM(${codingSessions.durationSeconds})`,
      sessionCount: sql<number>`COUNT(*)`,
      languageCount: sql<number>`COUNT(DISTINCT ${codingSessions.language})`,
      projectCount: sql<number>`COUNT(DISTINCT ${codingSessions.project})`,
    })
    .from(codingSessions)
    .where(
      and(
        eq(codingSessions.userId, userId),
        gte(codingSessions.startedAt, twelveWeeksAgo),
      ),
    )
    .groupBy(sql`DATE_TRUNC('week', ${codingSessions.startedAt})`)
    .orderBy(sql`DATE_TRUNC('week', ${codingSessions.startedAt}) DESC`)

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-2xl font-bold">Weekly Reports</h1>

      {weeklyReports.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No session data available for the last 12 weeks
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {weeklyReports.map((report) => (
            <Card key={report.weekStart}>
              <CardHeader>
                <CardTitle>
                  {formatWeekLabel(report.weekStart)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-6">
                  <div>
                    <p className="text-sm text-muted-foreground">Duration</p>
                    <p className="text-2xl font-bold">
                      {formatDuration(report.totalSeconds)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Sessions</p>
                    <p className="text-2xl font-bold">
                      {report.sessionCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Languages</p>
                    <p className="text-2xl font-bold">
                      {report.languageCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Projects</p>
                    <p className="text-2xl font-bold">
                      {report.projectCount}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
