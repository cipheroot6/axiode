import type { Plan, Role } from "@/types"
import { PLANS, TRIAL } from "@/lib/constants"

// All paid plans get full feature access — gating is on dev count and history depth
export function canAccessTeamFeatures(plan: Plan): boolean {
  void plan;
  return true // all paid tiers have team workspaces
}

// All paid plans get export — it's a core B2B feature
export function canExportData(plan: Plan): boolean {
  void plan;
  return true
}

// All paid plans can invite members — capped by maxDevs
export function canInviteMembers(plan: Plan): boolean {
  void plan;
  return true
}

export function canManageMembers(role: Role): boolean {
  return role === "primary_owner" || role === "co_owner"
}

export function canViewTeamAnalytics(role: Role): boolean {
  return role === "primary_owner" || role === "co_owner"
}

export function getHistoryDays(plan: Plan | null): number {
  if (!plan) return Infinity // trial has no history limit — let them see everything
  return PLANS[plan].historyDays
}

export function getMaxDevs(plan: Plan | null): number {
  if (!plan) return TRIAL.maxDevsAllowed // trial cap
  return PLANS[plan].maxDevs
}

// SSO + SAML: enterprise only
export function canUseSso(plan: Plan): boolean {
  return plan === "enterprise"
}

// Priority support: growth and above
export function hasPrioritySupport(plan: Plan): boolean {
  return plan === "growth" || plan === "scale" || plan === "enterprise"
}

// Determine which plan to pitch based on current dev count
// Used by the Day 7 lockout screen to show the right upgrade CTA
export function getRecommendedPlan(devCount: number): Plan {
  if (devCount <= PLANS.basic.maxDevs) return "basic"
  if (devCount <= PLANS.growth.maxDevs) return "growth"
  if (devCount <= PLANS.scale.maxDevs) return "scale"
  return "enterprise"
}

// Check if a workspace is currently in trial
export function isInTrial(trialEndsAt: Date | null): boolean {
  if (!trialEndsAt) return false
  return new Date() < trialEndsAt
}

// Check if trial has expired and workspace has no active subscription
export function isTrialExpired(
  trialEndsAt: Date | null,
  subscriptionStatus: string | null
): boolean {
  if (!trialEndsAt) return false
  const trialOver = new Date() >= trialEndsAt
  const notSubscribed = !subscriptionStatus || subscriptionStatus === "canceled"
  return trialOver && notSubscribed
}
