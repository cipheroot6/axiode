export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { db } from "@/lib/db"
import { workspaceMembers, codingSessions } from "@/lib/db/schema"
import { eq, desc, sql, and, gte } from "drizzle-orm"
import {
  getActivityHeatmap,
  getCodingStreak,
  getAICodingStats,
} from "@/lib/db/queries/analytics"
import { ActivityHeatmap } from "@/components/charts"
import { DashboardOverview } from "@/components/dashboard"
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
import { formatDuration, formatDate, groupSessions } from "@/lib/utils"
import { subDays } from "date-fns"
import { SessionDetailPopover } from "@/components/sessions/SessionDetailPopover"

import { unstable_cache } from "next/cache"

const getCachedDashboardData = unstable_cache(
  async (userId: string, sessionsLimit: number, timezone: string) => {
    const [streak, heatmapData, recentSessions, aiStats] = await Promise.all([
      getCodingStreak(userId, timezone),
      getActivityHeatmap(userId, 365, timezone),
      db.query.codingSessions.findMany({
        where: eq(codingSessions.userId, userId),
        orderBy: [desc(codingSessions.startedAt)],
        limit: sessionsLimit * 5,
      }).then((sessions) => groupSessions(sessions).slice(0, sessionsLimit)),
      getAICodingStats(userId, 7),
    ])
    return { streak, heatmapData, recentSessions, aiStats }
  },
  ['dashboard-data'],
  { revalidate: 60, tags: ['dashboard'] }
)

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const sp = await searchParams
  const sessionsLimit = parseInt(sp.limit as string) || 10

  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const cookieStore = await cookies()
  const timezone = cookieStore.get("x-timezone")?.value || "UTC"

  const cachedData = await getCachedDashboardData(userId, sessionsLimit, timezone)
  const streak = cachedData.streak
  const heatmapData = cachedData.heatmapData
  const aiStats = cachedData.aiStats

  // Restore Date objects from cache serialization
  const recentSessions = cachedData.recentSessions.map((s) => ({
    ...s,
    startedAt: new Date(s.startedAt),
    endedAt: new Date(s.endedAt)
  }))

  const weekAgo = subDays(new Date(), 7)
  const weeklyTotalSeconds = heatmapData
    .filter((d) => new Date(d.date) >= weekAgo)
    .reduce((sum, d) => sum + Number(d.totalSeconds), 0)

  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date())
  const todayTotalSeconds = Number(heatmapData.find(d => d.date === todayStr)?.totalSeconds ?? 0)

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Dashboard</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Monitor your programming productivity, streak milestones, and workspace analytics.
        </p>
      </div>

      <DashboardOverview
        streak={streak}
        weeklyTotalSeconds={weeklyTotalSeconds}
        todayTotalSeconds={todayTotalSeconds}
        aiStats={aiStats}
      />

      <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
        <CardHeader className="p-6">
          <CardTitle className="text-lg font-bold text-white">Activity</CardTitle>
          <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
            Daily coding contributions tracked across the workspace.
          </p>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-0">
          <ActivityHeatmap data={heatmapData} days={52} />
        </CardContent>
      </Card>

      <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
        <CardHeader className="p-6 pb-4">
          <CardTitle className="text-lg font-bold text-white">Recent Sessions</CardTitle>
          <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
            Detailed ledger of your latest active development sessions.
          </p>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-0">
          {/* Desktop structured table view */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-white/[0.04]">
                  <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold">Project</TableHead>
                  <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold">Language</TableHead>
                  <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold">Duration</TableHead>
                  <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold">Date</TableHead>
                  <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold w-10">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentSessions.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground/60 py-8"
                    >
                      No sessions yet
                    </TableCell>
                  </TableRow>
                ) : (
                  recentSessions.map((s) => (
                    <TableRow key={s.id} className="hover:bg-white/[0.01] border-white/[0.04] transition-colors">
                      <TableCell className="font-semibold text-white">
                        {s.project ?? "Untagged"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="bg-white/[0.04] border-none text-white/80 hover:bg-white/[0.08] text-xs font-semibold px-2 py-0.5">
                          {s.language ?? "Unknown"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-white/80 font-medium">{formatDuration(s.durationSeconds)}</TableCell>
                      <TableCell className="text-muted-foreground/60 font-medium">
                        {formatDate(s.startedAt)}
                      </TableCell>
                      <TableCell>
                        <SessionDetailPopover session={s} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile responsive card list view */}
          <div className="space-y-3.5 md:hidden">
            {recentSessions.length === 0 ? (
              <div className="text-center text-muted-foreground/60 py-8 text-sm">
                No sessions yet
              </div>
            ) : (
              recentSessions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col gap-3 rounded-xl border border-white/[0.04] bg-[#0c0c0e] p-4 transition-all hover:border-white/[0.1] hover:bg-white/[0.01] active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-white">
                      {s.project ?? "Untagged"}
                    </span>
                    <Badge variant="secondary" className="bg-white/[0.04] border-none text-white/80 text-xs px-2 py-0.5 font-semibold">
                      {s.language ?? "Unknown"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground/60 font-medium">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      {formatDuration(s.durationSeconds)}
                    </span>
                    <span>{formatDate(s.startedAt)}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {recentSessions.length === sessionsLimit && (
            <div className="mt-6 flex justify-center">
              <Link
                href={`/dashboard?limit=${sessionsLimit + 10}`}
                scroll={false}
                prefetch={false}
                className={buttonVariants({ variant: "outline", size: "sm", className: "bg-transparent text-white hover:bg-white/[0.04] border-white/[0.1]" })}
              >
                Load More
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
