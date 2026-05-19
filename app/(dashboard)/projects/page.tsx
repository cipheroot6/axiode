import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { getProjectSummaries } from "@/lib/db/queries/owner"
import { formatDuration } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>
}) {
  const sp = await searchParams
  const days = Math.min(Math.max(parseInt(sp.days ?? "30", 10) || 30, 7), 90)

  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.userId, session.user.id),
      inArray(workspaceMembers.role, ["primary_owner", "co_owner"])
    ),
  })
  if (!membership) redirect("/dashboard")

  const projects = await getProjectSummaries(membership.workspaceId, days)
  const totalSeconds = projects.reduce((sum, p) => sum + p.totalSeconds, 0)

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Projects</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Coding activity grouped by project across your workspace.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Period:</span>
        {[7, 30, 90].map((d) => (
          <a
            key={d}
            href={`/projects?days=${d}`}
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

      <Card>
        <CardContent className="p-0">
          <div className="divide-y divide-white/[0.06]">
            {projects.map((p) => {
              const pct = totalSeconds > 0 ? Math.round((p.totalSeconds / totalSeconds) * 100) : 0
              return (
                <Link
                  key={p.project}
                  href={`/projects/${p.projectSlug}?days=${days}`}
                  className="flex items-center gap-6 px-6 py-4 transition-colors hover:bg-white/[0.02]"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium truncate">{p.project}</p>
                      <span className="text-xs text-muted-foreground">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="hidden sm:flex items-center gap-6 text-sm text-muted-foreground">
                    <div className="text-right">
                      <p className="font-medium text-foreground">{formatDuration(p.totalSeconds)}</p>
                      <p className="text-xs">hours</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-foreground">{p.devCount}</p>
                      <p className="text-xs">devs</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-foreground">{p.sessionCount}</p>
                      <p className="text-xs">sessions</p>
                    </div>
                    <div className="text-right min-w-[80px]">
                      <p className="text-xs">
                        {p.lastActive
                          ? new Date(p.lastActive).toLocaleDateString()
                          : "Never"}
                      </p>
                    </div>
                  </div>
                </Link>
              )
            })}
            {projects.length === 0 && (
              <div className="px-6 py-12 text-center text-muted-foreground">
                No project data found for this period.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
