export const APP_NAME = "Axiode";
export const APP_DESCRIPTION = "Developer productivity tracker";
const rawUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
export const APP_URL = rawUrl.endsWith("/") ? rawUrl.slice(0, -1) : rawUrl;

export const GITHUB_SYNC_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

export const PLANS = {
  basic: {
    name: "Basic",
    price: 149,
    maxDevs: 10,
    historyDays: 30,
    variantId: process.env.LEMONSQUEEZY_BASIC_VARIANT_ID,
  },
  growth: {
    name: "Growth",
    price: 299,
    maxDevs: 25,
    historyDays: 90,
    variantId: process.env.LEMONSQUEEZY_GROWTH_VARIANT_ID,
  },
  scale: {
    name: "Scale",
    price: 499,
    maxDevs: 50,
    historyDays: 365,
    variantId: process.env.LEMONSQUEEZY_SCALE_VARIANT_ID,
  },
  enterprise: {
    name: "Enterprise",
    price: 499,
    maxDevs: Infinity,
    historyDays: Infinity,
    sso: true,
    variantId: process.env.LEMONSQUEEZY_ENTERPRISE_VARIANT_ID,
  },
} as const

export const TRIAL = {
  durationDays: 7,
  maxDevsAllowed: 25,
} as const

export const ROLES = {
  primary_owner: "primary_owner",
  co_owner: "co_owner",
  developer: "developer",
} as const

for (const [key, plan] of Object.entries(PLANS)) {
  const variantId = Number(plan.variantId)
  if (isNaN(variantId) || variantId === 0) {
    console.warn(`[billing] LEMONSQUEEZY_${key.toUpperCase()}_VARIANT_ID is not configured or invalid`)
  }
}
