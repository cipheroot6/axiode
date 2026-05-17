import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { PLANS } from "@/lib/constants"
import type { Plan } from "@/types"
import { createCheckoutSession, openCustomerPortal } from "@/actions/billing"
import { formatDate } from "@/lib/utils"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

const PLAN_KEYS: Plan[] = ["basic", "growth", "scale", "ultra"]

export default async function BillingPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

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
          Manage your subscription plan.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current Plan</CardTitle>
          <CardDescription>
            {currentPlan
              ? `${PLANS[currentPlan].name} — $${PLANS[currentPlan].price}/mo`
              : "Free Trial"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Status:</span>
            {isSubscribed ? (
              <Badge>Active</Badge>
            ) : currentPlan ? (
              <Badge variant="secondary">{workspace.subscriptionStatus}</Badge>
            ) : (
              <Badge variant="outline">Trial</Badge>
            )}
          </div>
          {workspace.trialEndsAt && !currentPlan && (
            <p className="text-sm text-muted-foreground">
              Trial ends {formatDate(workspace.trialEndsAt)}
            </p>
          )}
        </CardContent>
        {workspace.lsSubscriptionId && (
          <CardFooter>
            <form action={async () => { await openCustomerPortal(workspace.id); }}>
              <Button type="submit" variant="outline">
                Manage billing
              </Button>
            </form>
          </CardFooter>
        )}
      </Card>

      <div>
        <h2 className="text-lg font-semibold mb-4">Available Plans</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLAN_KEYS.map((key) => {
            const plan = PLANS[key]
            const isCurrent = currentPlan === key
            const isUpgrade =
              currentPlanIndex >= 0 &&
              PLAN_KEYS.indexOf(key) > currentPlanIndex

            return (
              <Card key={key}>
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>${plan.price}/month</CardDescription>
                </CardHeader>
                <CardContent className="space-y-1.5">
                  <p className="text-sm text-muted-foreground">
                    {plan.maxDevs === Infinity
                      ? "Unlimited developers"
                      : `Up to ${plan.maxDevs} developers`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {plan.historyDays === Infinity
                      ? "Unlimited history"
                      : `${plan.historyDays}-day history`}
                  </p>
                  {"sso" in plan && plan.sso && (
                    <p className="text-sm text-muted-foreground">
                      SSO included
                    </p>
                  )}
                </CardContent>
                <CardFooter>
                  {isCurrent ? (
                    <Badge
                      variant="secondary"
                      className="w-full justify-center"
                    >
                      Current plan
                    </Badge>
                  ) : (
                    <form
                      action={async () => { await createCheckoutSession(workspace.id, key); }}
                      className="w-full"
                    >
                      <Button
                        type="submit"
                        variant={isUpgrade ? "default" : "outline"}
                        className="w-full"
                        size="sm"
                      >
                        {currentPlan ? (isUpgrade ? "Upgrade" : "Switch") : "Subscribe"}
                      </Button>
                    </form>
                  )}
                </CardFooter>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
