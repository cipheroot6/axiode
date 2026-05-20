import { auth } from "@/lib/auth/config"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces, users } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { isTrialExpired } from "@/lib/permissions"
import { getTrialInsights } from "@/lib/db/queries/analytics"
import { LockoutScreen } from "@/components/trial/LockoutScreen"
import { DashboardShell } from "@/components/shared"
import type { Role } from "@/types"
import { headers } from "next/headers"
import { VerificationPrompt } from "@/components/settings/VerificationPrompt"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()

  if (!session?.user?.id) {
    redirect("/login")
  }

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })

  if (!membership) {
    redirect("/onboarding")
  }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, membership.workspaceId),
  })

  if (workspace && isTrialExpired(workspace.trialEndsAt, workspace.subscriptionStatus)) {
    const headersList = await headers()
    const timezone = headersList.get("x-vercel-ip-timezone") || "UTC"
    const insights = await getTrialInsights(workspace.id, timezone)
    return <LockoutScreen workspaceId={workspace.id} insights={insights} />
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
  })

  const emailVerified = user?.emailVerified !== null

  return (
    <DashboardShell
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }}
      role={membership.role as Role}
    >
      {children}
      <VerificationPrompt emailVerified={emailVerified} role={membership.role} />
    </DashboardShell>
  )
}
