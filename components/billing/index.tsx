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
import { createCheckoutSession, cancelMockSubscription } from "@/actions/billing"
import type { Plan } from "@/types"

interface BillingOverviewProps {
  currentPlan: string | null
  currentPlanLabel: string
  currentPlanPrice: number
  subscriptionStatus: string | null
  isSubscribed: boolean
  trialEndsAtFormatted: string | null
  hasLemonSqueezyId: boolean
  workspaceId: string
}

export function BillingOverview({
  currentPlan,
  currentPlanLabel,
  currentPlanPrice,
  subscriptionStatus,
  isSubscribed,
  trialEndsAtFormatted,
  hasLemonSqueezyId,
  workspaceId,
}: BillingOverviewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Current Plan</CardTitle>
        <CardDescription>
          {currentPlan
            ? `${currentPlanLabel} — $${currentPlanPrice}/mo`
            : "Free Trial"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Status:</span>
          {isSubscribed ? (
            <Badge>Active</Badge>
          ) : currentPlan ? (
            <Badge variant="secondary">{subscriptionStatus}</Badge>
          ) : (
            <Badge variant="outline">Trial</Badge>
          )}
        </div>
        {trialEndsAtFormatted && !currentPlan && (
          <p className="text-sm text-muted-foreground">
            Trial ends {trialEndsAtFormatted}
          </p>
        )}
      </CardContent>
      {hasLemonSqueezyId && isSubscribed && (
        <CardFooter>
          <form
            action={async () => {
              const res = await cancelMockSubscription(workspaceId)
              if (res && !res.success) {
                const { toast } = await import("sonner")
                toast.error(res.error)
              }
            }}
          >
            <Button type="submit" variant="outline">
              Cancel plan (Demo)
            </Button>
          </form>
        </CardFooter>
      )}
    </Card>
  )
}

interface SubscriptionPlansProps {
  currentPlan: string | null
  currentPlanIndex: number
  workspaceId: string
  PLAN_KEYS: Plan[]
  PLANS: Record<
    string,
    {
      name: string
      price: number
      maxDevs: number
      historyDays: number
      sso?: boolean
    }
  >
}

export function SubscriptionPlans({
  currentPlan,
  currentPlanIndex,
  workspaceId,
  PLAN_KEYS,
  PLANS,
}: SubscriptionPlansProps) {
  return (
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
                    action={async () => {
                      const res = await createCheckoutSession(workspaceId, key as Plan)
                      if (res && !res.success) {
                        const { toast } = await import("sonner")
                        toast.error(res.error)
                      }
                    }}
                    className="w-full"
                  >
                    <Button
                      type="submit"
                      variant={isUpgrade ? "default" : "outline"}
                      className="w-full"
                      size="sm"
                    >
                      {currentPlan
                        ? isUpgrade
                          ? "Upgrade"
                          : "Switch"
                        : "Subscribe"}
                    </Button>
                  </form>
                )}
              </CardFooter>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
