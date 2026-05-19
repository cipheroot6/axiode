import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { getActivityFeed } from "@/lib/db/queries/owner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ActivityFeed } from "@/components/owner/ActivityFeed"

export default async function FeedPage() {
  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.userId, session.user.id),
      inArray(workspaceMembers.role, ["primary_owner", "co_owner"])
    ),
  })
  if (!membership) redirect("/dashboard")

  const feed = await getActivityFeed(membership.workspaceId, 50)

  const serialized = feed.map((row) => ({
    ...row,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt.toISOString(),
  }))

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Activity Feed</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Live coding activity across your workspace.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Live Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityFeed
            initial={serialized as unknown as typeof feed}
            workspaceId={membership.workspaceId}
          />
        </CardContent>
      </Card>
    </div>
  )
}
