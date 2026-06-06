import { auth } from "@/lib/auth/config"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces, users } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { isTrialExpired } from "@/lib/permissions"
import { getTrialInsights } from "@/lib/db/queries/analytics"
import { LockoutScreen } from "@/components/trial/LockoutScreen"
import { DashboardShell } from "@/components/shared"
import type { Role } from "@/types"
import { headers, cookies } from "next/headers"
import { VerificationPrompt } from "@/components/settings/VerificationPrompt"
import { redis } from "@/lib/upstash/redis"
import { after } from "next/server"
import { TimezoneProvider } from "@/components/providers/timezone-provider"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()

  if (!session?.user?.id) {
    redirect("/login")
  }

  const cookieStore = await cookies()
  const activeWorkspaceId = cookieStore.get("active_workspace_id")?.value

  let membership;
  if (activeWorkspaceId) {
    membership = await db.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.userId, session.user.id),
        eq(workspaceMembers.workspaceId, activeWorkspaceId)
      ),
    })
  }

  if (!membership) {
    membership = await db.query.workspaceMembers.findFirst({
      where: eq(workspaceMembers.userId, session.user.id),
    })
  }

  if (!membership) {
    redirect("/onboarding")
  }

  // Update active workspace ID in Redis for real-time IDE heartbeat mapping (24h TTL)
  const wsCacheKey = `axiode:user:${session.user.id}:workspaceId`
  after(async () => {
    try {
      await redis.set(wsCacheKey, membership.workspaceId, { ex: 86400 })
    } catch (err) {
      console.error("Failed to update active workspace cache in layout:", err)
    }
  })

  const [workspace, user, userWorkspaces] = await Promise.all([
    db.query.workspaces.findFirst({
      where: eq(workspaces.id, membership.workspaceId),
    }),
    db.query.users.findFirst({
      where: eq(users.id, session.user.id),
    }),
    db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, session.user.id)),
  ])

  if (workspace && isTrialExpired(workspace.trialEndsAt, workspace.subscriptionStatus)) {
    const timezone = cookieStore.get("x-timezone")?.value || "UTC"
    const insights = await getTrialInsights(workspace.id, timezone)
    return <LockoutScreen workspaceId={workspace.id} insights={insights} />
  }

  const emailVerified = user?.emailVerified !== null

  return (
    <DashboardShell
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }}
      role={membership.role as Role}
      workspaces={userWorkspaces}
      activeWorkspace={workspace ? { id: workspace.id, name: workspace.name, slug: workspace.slug } : undefined}
    >
      <TimezoneProvider />
      {children}
      <VerificationPrompt emailVerified={emailVerified} role={membership.role} />
    </DashboardShell>
  )
}
