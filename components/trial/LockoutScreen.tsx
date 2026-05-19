"use client"

import { PLANS } from "@/lib/constants"
import { getRecommendedPlan } from "@/lib/permissions"
import { createCheckoutSession } from "@/actions/billing"
import { Button } from "@/components/ui/button"
import { formatDuration } from "@/lib/utils"

type TrialInsights = {
  microSessions: { count: number; totalSeconds: number }
  offHoursWork: { count: number; totalSeconds: number }
  activeDevCount: number
  totalUnloggedHours: number
}

export function LockoutScreen({
  workspaceId,
  insights,
}: {
  workspaceId: string
  insights: TrialInsights
}) {
  const recommendedPlan = getRecommendedPlan(insights.activeDevCount)
  const plan = PLANS[recommendedPlan]

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-2xl w-full space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">
            Your 7-day trial has ended.
          </h1>
          <p className="text-muted-foreground text-lg">
            Here is what DevPulse caught while your team was working.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="border rounded-xl p-6 space-y-1">
            <p className="text-sm text-muted-foreground uppercase tracking-wide">
              Micro-sessions caught
            </p>
            <p className="text-4xl font-bold">
              {insights.microSessions.count}
            </p>
            <p className="text-sm text-muted-foreground">
              {formatDuration(insights.microSessions.totalSeconds)} of sub-15-min
              coding bursts. Manual trackers miss 90% of these.
            </p>
          </div>

          <div className="border rounded-xl p-6 space-y-1">
            <p className="text-sm text-muted-foreground uppercase tracking-wide">
              Off-hours work detected
            </p>
            <p className="text-4xl font-bold">
              {formatDuration(insights.offHoursWork.totalSeconds)}
            </p>
            <p className="text-sm text-muted-foreground">
              {insights.offHoursWork.count} sessions logged outside 9am–5pm.
              Are your devs invoicing for their Saturday fixes?
            </p>
          </div>
        </div>

        <div className="border rounded-xl p-6 space-y-4 bg-muted/40">
          <p className="text-xl font-semibold">
            DevPulse found{" "}
            <span className="text-primary">
              {insights.totalUnloggedHours} high-risk unbilled hours
            </span>{" "}
            across your {insights.activeDevCount} active developer
            {insights.activeDevCount === 1 ? "" : "s"} this week.
          </p>
          <p className="text-muted-foreground">
            Upgrade to the <strong>{plan.name} Plan</strong> at{" "}
            <strong>${plan.price}/month</strong> to unlock your
            dashboard and start recovering that revenue.
          </p>

          <Button
            size="lg"
            className="w-full"
            onClick={async () => {
              const res = await createCheckoutSession(workspaceId, recommendedPlan)
              if (res && !res.success) {
                const { toast } = await import("sonner")
                toast.error(res.error)
              }
            }}
          >
            Upgrade to {plan.name} — ${plan.price}/month
          </Button>

          <p className="text-xs text-center text-muted-foreground">
            Need a different plan?{" "}
            <a href="/pricing" className="underline">
              View all plans
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
