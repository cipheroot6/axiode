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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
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
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <ExportButton
          workspaceId={membership.workspaceId}
          from={from}
          to={to}
          canExport={canExport}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity Timeline</CardTitle>
          <CardDescription>
            Daily coding activity over the last 30 days
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ActivityLineChart data={heatmap} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Languages</CardTitle>
            <CardDescription>
              Distribution across programming languages
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LanguagePieChart data={languages} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Projects</CardTitle>
            <CardDescription>
              Hours per project over the last 30 days
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProjectBarChart data={projects} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
