import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import {
  getActivityHeatmap,
  getLanguageBreakdown,
  getProjectBreakdown,
} from "@/lib/db/queries/analytics"
import { ActivityLineChart, LanguagePieChart, ProjectBarChart } from "@/components/charts"
import { ExportButton } from "@/components/analytics"
import { canExportData } from "@/lib/permissions"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { subDays } from "date-fns"

export default async function AnalyticsPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, membership.workspaceId),
  })

  const plan = workspace?.plan
  const canExport = !!(plan && canExportData(plan))

  const to = new Date()
  const from = subDays(to, 30)

  const [heatmap, languages, projects] = await Promise.all([
    getActivityHeatmap(userId, 30),
    getLanguageBreakdown(userId, 30),
    getProjectBreakdown(userId, 30),
  ])

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Analytics</h1>
          <div className="shrink-0">
            <ExportButton
              workspaceId={membership.workspaceId}
              from={from}
              to={to}
              canExport={canExport}
            />
          </div>
        </div>
        <p className="text-sm text-muted-foreground/60 font-medium pr-2 sm:pr-0">
          Explore your coding language distribution, active project breakdowns, and historical development trends.
        </p>
      </div>

      <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
        <CardHeader className="p-6">
          <CardTitle className="text-lg font-bold text-white">Activity Timeline</CardTitle>
          <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
            Daily coding activity over the last 30 days.
          </p>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-0">
          <ActivityLineChart data={heatmap} days={30} />
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
          <CardHeader className="p-6">
            <CardTitle className="text-lg font-bold text-white">Languages</CardTitle>
            <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
              Distribution across programming languages.
            </p>
          </CardHeader>
          <CardContent className="px-6 pb-6 pt-0">
            <LanguagePieChart data={languages} />
          </CardContent>
        </Card>

        <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
          <CardHeader className="p-6">
            <CardTitle className="text-lg font-bold text-white">Projects</CardTitle>
            <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
              Hours per project over the last 30 days.
            </p>
          </CardHeader>
          <CardContent className="px-6 pb-6 pt-0">
            <ProjectBarChart data={projects} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
