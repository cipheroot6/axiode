export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { PLANS } from "@/lib/constants"
import type { Plan } from "@/types"
import { formatDate } from "@/lib/utils"
import { BillingOverview, SubscriptionPlans } from "@/components/billing"
import { cookies } from "next/headers"

const PLAN_KEYS: Plan[] = ["basic", "growth", "scale", "enterprise"]

export default async function BillingPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const cookieStore = await cookies()
  const activeWorkspaceId = cookieStore.get("active_workspace_id")?.value

  let membership
  if (activeWorkspaceId) {
    membership = await db.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.workspaceId, activeWorkspaceId)
      ),
    })
  }

  if (!membership) {
    membership = await db.query.workspaceMembers.findFirst({
      where: eq(workspaceMembers.userId, userId),
    })
  }

  if (!membership) redirect("/onboarding")
  if (membership.role !== "primary_owner") redirect("/dashboard")

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, membership.workspaceId),
  })
  if (!workspace) redirect("/onboarding")

  const currentPlan = workspace.plan as Plan | null
  const isSubscribed =
    workspace.subscriptionStatus === "active" ||
    workspace.subscriptionStatus === "past_due"
  const currentPlanIndex = currentPlan ? PLAN_KEYS.indexOf(currentPlan) : -1

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Billing</h1>
        <p className="text-muted-foreground mt-1">
          Manage your subscription plan (demo mode — no real charges are made).
        </p>
      </div>

      <BillingOverview
        currentPlan={currentPlan}
        currentPlanLabel={currentPlan ? PLANS[currentPlan].name : ""}
        currentPlanPrice={currentPlan ? PLANS[currentPlan].price : 0}
        subscriptionStatus={workspace.subscriptionStatus}
        isSubscribed={isSubscribed}
        trialEndsAtFormatted={workspace.trialEndsAt ? formatDate(workspace.trialEndsAt) : null}
        hasLemonSqueezyId={!!workspace.lsSubscriptionId}
        workspaceId={workspace.id}
      />

      <SubscriptionPlans
        currentPlan={currentPlan}
        currentPlanIndex={currentPlanIndex}
        workspaceId={workspace.id}
        PLAN_KEYS={PLAN_KEYS}
        PLANS={PLANS}
      />
    </div>
  )
}
