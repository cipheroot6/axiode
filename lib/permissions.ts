import type { Plan, Role } from "@/types"

// Team features: agency only
export function canAccessTeamFeatures(plan: Plan): boolean {
  return plan === "agency"
}

// CSV/PDF export: freelancer and agency
export function canExportData(plan: Plan): boolean {
  return plan === "freelancer" || plan === "agency"
}

// Inviting members: agency only (freelancer is always 1 user)
export function canInviteMembers(plan: Plan): boolean {
  return plan === "agency"
}

export function canManageMembers(role: Role): boolean {
  return role === "owner"
}

export function canViewTeamAnalytics(role: Role): boolean {
  return role === "owner" || role === "member"
}

// Freelancer and agency both get unlimited history
export function getHistoryDays(plan: Plan): number {
  if (plan === "free") return 14
  return Infinity
}

export function getMaxMembers(plan: Plan): number {
  if (plan === "free" || plan === "freelancer") return 1
  return Infinity // agency has no hard cap — extra seats billed at $10/mo each
}

// Project tagging and custom report dates: freelancer and agency
export function canUseAdvancedReporting(plan: Plan): boolean {
  return plan === "freelancer" || plan === "agency"
}
