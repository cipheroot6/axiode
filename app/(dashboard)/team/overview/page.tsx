export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { getTeamOverview } from "@/lib/db/queries/owner"
import { formatDuration } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TeamOverviewGrid } from "@/components/owner/TeamOverviewGrid"

export default async function TeamOverviewPage() {
  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.userId, session.user.id),
      inArray(workspaceMembers.role, ["primary_owner", "co_owner"])
    ),
  })
  if (!membership) redirect("/dashboard")

  const members = await getTeamOverview(membership.workspaceId)

  const totalSeconds = members.reduce((sum, m) => sum + m.totalSeconds, 0)
  const activeDevs = members.filter((m) => m.role === "developer" && m.isActive).length
  const totalDevs = members.filter((m) => m.role === "developer").length
  const topProjects = members
    .filter((m) => m.topProject)
    .reduce<Record<string, number>>((acc, m) => {
      acc[m.topProject!] = (acc[m.topProject!] ?? 0) + 1
      return acc
    }, {})
  const topTeamProject = Object.entries(topProjects).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "N/A"

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Team Overview</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Weekly coding activity across your workspace.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="text-center">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Team Hours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{formatDuration(totalSeconds, false)}</p>
            <p className="text-xs text-muted-foreground mt-1">This week</p>
          </CardContent>
        </Card>
        <Card className="text-center">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Devs Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{activeDevs}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {totalDevs} total developers
            </p>
          </CardContent>
        </Card>
        <Card className="col-span-2 md:col-span-1 text-center">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Top Project
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{topTeamProject}</p>
            <p className="text-xs text-muted-foreground mt-1">Across all active devs</p>
          </CardContent>
        </Card>
      </div>

      <TeamOverviewGrid
        members={members.filter((m) => m.userId !== session.user.id)}
        workspaceId={membership.workspaceId}
        viewerRole={membership.role}
      />
    </div>
  )
}
