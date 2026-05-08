export const PLANS = {
  solo: { name: "Solo", price: 0, features: [] },
  team: { name: "Team", price: 1200, features: [] }, // $12/mo in cents
  pro: { name: "Pro", price: 2900, features: [] }, // $29/mo in cents
} as const;

export type PlanTier = keyof typeof PLANS;
