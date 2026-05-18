import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, codingSessions } from "@/lib/db/schema"
import { eq, desc } from "drizzle-orm"
import { SessionTimer, SessionList } from "@/components/sessions"

export default async function SessionsPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })

  if (!membership) redirect("/onboarding")

  const recentSessions = await db.query.codingSessions.findMany({
    where: eq(codingSessions.workspaceId, membership.workspaceId),
    orderBy: desc(codingSessions.startedAt),
    limit: 20,
  })

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Sessions</h1>
        <p className="text-muted-foreground mt-1">
          Track and review your coding sessions.
        </p>
      </div>
      <SessionTimer workspaceId={membership.workspaceId} />
      <SessionList sessions={recentSessions} />
    </div>
  )
}
