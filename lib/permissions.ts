import { PlanTier } from "./stripe/plans";

export function canAccessFeature(plan: PlanTier, feature: string): boolean {
  // TODO: implement plan gating based on PLANS config
  return true;
}

export function getPlanLimits(plan: PlanTier) {
  switch (plan) {
    case "solo":
      return { maxMembers: 1, historyDays: 30 };
    case "team":
      return { maxMembers: 5, historyDays: 90 };
    case "pro":
      return { maxMembers: Infinity, historyDays: Infinity };
  }
}
