export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect, notFound } from "next/navigation"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { getDevProfile } from "@/lib/db/queries/owner"
import { formatDuration } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ActivityHeatmap, ActivityLineChart, LanguagePieChart, ProjectBarChart } from "@/components/charts"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cookies } from "next/headers"

function getInitials(name: string | null): string {
  if (!name) return "?"
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export default async function DevDrilldownPage({
  params,
  searchParams,
}: {
  params: Promise<{ memberId: string }>
  searchParams: Promise<{ days?: string; limit?: string }>
}) {
  const { memberId } = await params
  const sp = await searchParams
  const days = Math.min(Math.max(parseInt(sp.days ?? "30", 10) || 30, 7), 90)
  const sessionsLimit = parseInt(sp.limit as string) || 20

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

  const profile = await getDevProfile(membership.workspaceId, memberId, days, timezone, sessionsLimit)
  if (!profile) notFound()

  const { member, heatmap, languages, projects, recentSessions } = profile

  const totalSeconds = heatmap.reduce((sum, d) => sum + Number(d.totalSeconds), 0)
  
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date())
  const todayTotalSeconds = Number(heatmap.find(d => d.date === todayStr)?.totalSeconds ?? 0)

  const topProject = projects[0]?.project ?? "Untagged"

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="size-14 shrink-0">
            {member.image && <AvatarImage src={member.image} alt={member.name ?? ""} />}
            <AvatarFallback className="text-lg">{getInitials(member.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-white truncate">{member.name ?? "Unnamed"}</h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground mt-1">
              <span className="truncate">{member.email}</span>
              <span aria-hidden="true" className="text-muted-foreground/30">·</span>
              <Badge variant={member.role === "primary_owner" || member.role === "co_owner" ? "default" : "secondary"} className="capitalize">
                {member.role?.replace("_", " ")}
              </Badge>
              <span aria-hidden="true" className="text-muted-foreground/30">·</span>
              <span className="shrink-0">Joined {new Date(member.joinedAt).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 mt-2 sm:mt-0">
          {[30, 60, 90].map((d) => (
            <a
              key={d}
              href={`/team/${memberId}?days=${d}`}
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

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Hours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatDuration(totalSeconds)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Time Coded Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatDuration(todayTotalSeconds)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Top Project
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold truncate">{topProject}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Projects
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{projects.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityLineChart data={heatmap} days={days} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activity Heatmap</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityHeatmap data={heatmap} days={52} />
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Languages</CardTitle>
          </CardHeader>
          <CardContent>
            <LanguagePieChart data={languages} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Projects</CardTitle>
          </CardHeader>
          <CardContent>
            <ProjectBarChart
              data={projects.map((p) => ({
                project: p.project,
                totalSeconds: p.totalSeconds,
                sessionCount: 0,
              }))}
            />
          </CardContent>
        </Card>
      </div>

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
                <TableHead>Source</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentSessions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.project ?? "Untagged"}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{s.language ?? "Unknown"}</Badge>
                  </TableCell>
                  <TableCell>{formatDuration(s.durationSeconds)}</TableCell>
                  <TableCell className="capitalize">{s.source}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(s.startedAt).toLocaleDateString()}
                  </TableCell>
                </TableRow>
              ))}
              {recentSessions.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    No sessions found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {recentSessions.length === sessionsLimit && (
            <div className="mt-6 flex justify-center">
              <Link
                href={`/team/${memberId}?days=${days}&limit=${sessionsLimit + 10}`}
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
