export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect, notFound } from "next/navigation"
import { cookies } from "next/headers"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { getProjectDetail } from "@/lib/db/queries/owner"
import { formatDuration } from "@/lib/utils"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ActivityLineChart } from "@/components/charts"
import Link from "next/link"

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectSlug: string }>
  searchParams: Promise<{ days?: string }>
}) {
  const { projectSlug } = await params
  const sp = await searchParams
  const days = Math.min(Math.max(parseInt(sp.days ?? "30", 10) || 30, 7), 90)

  const project = decodeURIComponent(projectSlug)

  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.userId, session.user.id),
      inArray(workspaceMembers.role, ["primary_owner", "co_owner"])
    ),
  })
  if (!membership) redirect("/dashboard")

  const cookieStore = await cookies()
  const timezone = cookieStore.get("x-timezone")?.value || "UTC"

  const detail = await getProjectDetail(membership.workspaceId, project, days, timezone)
  if (!detail) notFound()

  const totalSeconds = detail.devBreakdown.reduce((sum, d) => sum + d.totalSeconds, 0)

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">{detail.project}</h1>
          <p className="text-sm text-muted-foreground/60 mt-1">
            {formatDuration(totalSeconds)} total · {detail.devBreakdown.length} devs
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[7, 30, 90].map((d) => (
            <a
              key={d}
              href={`/projects/${projectSlug}?days=${d}`}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                days === d
                  ? "bg-primary text-primary-foreground"
                  : "bg-white/[0.05] text-muted-foreground hover:bg-white/[0.1]"
              }`}
            >
              {d}d
            </a>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityLineChart
            data={detail.dailyHours.map((d) => ({
              date: d.date,
              totalSeconds: Number(d.totalSeconds),
            }))}
            days={days}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Developer Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-white/[0.06]">
            {detail.devBreakdown.map((dev) => (
              <Link
                key={dev.userId}
                href={`/team/${dev.userId}`}
                prefetch={false}
                className="flex items-center gap-4 px-6 py-4 transition-colors hover:bg-white/[0.02]"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{dev.name ?? "Unnamed"}</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                    <span>{formatDuration(dev.totalSeconds)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dev.sessionCount} sessions</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Last active{" "}
                      {dev.lastActive
                        ? new Date(dev.lastActive).toLocaleDateString()
                        : "Never"}
                    </span>
                  </div>
                </div>
                <div className="text-sm font-medium">
                  {totalSeconds > 0
                    ? `${Math.round((dev.totalSeconds / totalSeconds) * 100)}%`
                    : "0%"}
                </div>
              </Link>
            ))}
            {detail.devBreakdown.length === 0 && (
              <div className="px-6 py-12 text-center text-muted-foreground">
                No developer data found for this project.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
