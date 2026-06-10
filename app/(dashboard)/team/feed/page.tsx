export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { getActivityFeed } from "@/lib/db/queries/owner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ActivityFeed } from "@/components/owner/ActivityFeed"
import { cookies } from "next/headers"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

const DEMO_WORKSPACE_SLUGS = new Set([
  "foxlight-studio",
  "wavelength-labs",
  "crestline-digital",
])

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const sp = await searchParams
  const filterValue = ["all", "high-risk", "off-hours", "micro"].includes(sp.filter as string) ? (sp.filter as string) : "all"
  const filter = filterValue as "all" | "high-risk" | "off-hours" | "micro"
  const limit = parseInt(sp.limit as string) || 20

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
  const [workspace] = await db
    .select({ slug: workspaces.slug })
    .from(workspaces)
    .where(eq(workspaces.id, membership.workspaceId))
    .limit(1)
  const isDemo = workspace && DEMO_WORKSPACE_SLUGS.has(workspace.slug)
  const timezone = isDemo ? "America/New_York" : cookieStore.get("x-timezone")?.value || "America/New_York"

  const feed = await getActivityFeed(membership.workspaceId, limit, filter, timezone)

  const serialized = feed.map((row) => ({
    ...row,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt.toISOString(),
  }))

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Activity Feed</h1>
          <p className="text-sm text-muted-foreground/60 font-medium">
            Recent coding activity across your workspace.
          </p>
        </div>

        <div className="inline-flex h-9 items-center justify-center rounded-lg bg-white/[0.04] p-1 text-muted-foreground">
          <Link
            href="?filter=all"
            prefetch={false}
            className={cn(
              "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              filter === "all" ? "bg-white/[0.1] text-foreground shadow" : "hover:text-foreground hover:bg-white/[0.05]"
            )}
          >
            All Activity
          </Link>
          <Link
            href="?filter=off-hours"
            prefetch={false}
            className={cn(
              "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              filter === "off-hours" ? "bg-indigo-500/20 text-indigo-400 shadow" : "hover:text-indigo-400/80 hover:bg-white/[0.05]"
            )}
          >
            Off Hours
          </Link>
          <Link
            href="?filter=micro"
            prefetch={false}
            className={cn(
              "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              filter === "micro" ? "bg-rose-500/20 text-rose-400 shadow" : "hover:text-rose-400/80 hover:bg-white/[0.05]"
            )}
          >
            Micro
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {filter === "high-risk" ? "Likely Missed Activity" :
             filter === "off-hours" ? "Off Hours Activity" :
             filter === "micro" ? "Micro Sessions" :
             "Recent Activity"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityFeed
            initial={serialized as unknown as typeof feed}
            workspaceId={membership.workspaceId}
          />
          {feed.length === limit && (
            <div className="mt-6 flex justify-center">
              <Link
                href={`?filter=${filter}&limit=${limit + 10}`}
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
