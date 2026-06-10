export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, codingSessions } from "@/lib/db/schema"
import { eq, and, desc, gte } from "drizzle-orm"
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
    where: (membership.role === "primary_owner" || membership.role === "co_owner")
      ? and(
          eq(codingSessions.workspaceId, membership.workspaceId),
          gte(codingSessions.durationSeconds, 60)
        )
      : and(
          eq(codingSessions.workspaceId, membership.workspaceId),
          eq(codingSessions.userId, userId),
          gte(codingSessions.durationSeconds, 60)
        ),
    orderBy: desc(codingSessions.startedAt),
    limit: 20,
  })

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Sessions</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Real-time activity tracker and ledger for your meetings, research, debugging, and development sprints.
        </p>
      </div>
      <SessionTimer workspaceId={membership.workspaceId} />
      <SessionList sessions={recentSessions} />
    </div>
  )
}
