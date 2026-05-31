import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { getBillingInsights } from "@/lib/db/queries/owner"
import { formatDuration } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BillingInsightsDashboard } from "@/components/owner/BillingInsightsDashboard"
import { headers } from "next/headers"

const DEMO_WORKSPACE_SLUGS = new Set([
  "foxlight-studio",
  "wavelength-labs",
  "crestline-digital",
])

export default async function InsightsPage() {
  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.userId, session.user.id),
      inArray(workspaceMembers.role, ["primary_owner", "co_owner"])
    ),
  })
  if (!membership) redirect("/dashboard")

  const headersList = await headers()
  const [workspace] = await db
    .select({ slug: workspaces.slug })
    .from(workspaces)
    .where(eq(workspaces.id, membership.workspaceId))
    .limit(1)
  const isDemo = workspace && DEMO_WORKSPACE_SLUGS.has(workspace.slug)
  // Force America/New_York for demo workspaces — seed data is designed for US East Coast hours
  const timezone = isDemo ? "America/New_York" : headersList.get("x-vercel-ip-timezone") || "America/New_York"
  const insights = await getBillingInsights(membership.workspaceId, timezone)

  const totalHighRiskSeconds = insights.totalHighRiskSeconds

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Billing Insights</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Quantify the revenue impact of automated time tracking.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Team Hours This Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {formatDuration(insights.thisWeek.totalSeconds)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {insights.thisWeek.activeDevs} active devs · {insights.thisWeek.sessionCount} sessions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Week-over-Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            {insights.weekOverWeekChange !== null ? (
              <>
                <p
                  className={`text-3xl font-bold ${
                    insights.weekOverWeekChange >= 0
                      ? "text-emerald-500"
                      : "text-red-500"
                  }`}
                >
                  {insights.weekOverWeekChange >= 0 ? "+" : ""}
                  {insights.weekOverWeekChange}%
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {insights.weekOverWeekChange >= 0
                    ? "Increase from last week"
                    : "Decrease from last week"}
                </p>
              </>
            ) : (
              <>
                <p className="text-3xl font-bold text-muted-foreground">—</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Need another week of data
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Devs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{insights.thisWeek.activeDevs}</p>
            <p className="text-xs text-muted-foreground mt-1">This week</p>
          </CardContent>
        </Card>
      </div>

      <h2 className="text-xl font-bold tracking-tight">High-Risk Unbilled Hours</h2>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-amber-500/20">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Micro-sessions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-3xl font-bold">{insights.microSessions.count}</p>
            <p className="text-sm text-muted-foreground">
              {formatDuration(insights.microSessions.totalSeconds)} of sub-15-min
              coding bursts. Manual trackers miss 90% of these.
            </p>
          </CardContent>
        </Card>

        <Card className="border-amber-500/20">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Off-hours Work</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-3xl font-bold">
              {formatDuration(insights.offHoursWork.totalSeconds)}
            </p>
            <p className="text-sm text-muted-foreground">
              {insights.offHoursWork.count} sessions logged outside 9–5 or on
              weekends. Are your devs invoicing for these?
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-primary/20 bg-primary/[0.03]">
        <CardHeader>
          <CardTitle className="text-lg">
            Axiode caught{" "}
            <span className="text-primary">
              {formatDuration(totalHighRiskSeconds)}
            </span>{" "}
            of high-risk unbilled work this week
          </CardTitle>
        </CardHeader>
        <CardContent>
          <BillingInsightsDashboard totalHighRiskSeconds={totalHighRiskSeconds} />
        </CardContent>
      </Card>
    </div>
  )
}
