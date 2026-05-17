import type { Plan } from "@/types"

export const LS_PLANS: Record<Plan, { variantId: number; plan: Plan }> = {
  basic: {
    variantId: Number(process.env.LEMONSQUEEZY_BASIC_VARIANT_ID),
    plan: "basic",
  },
  growth: {
    variantId: Number(process.env.LEMONSQUEEZY_GROWTH_VARIANT_ID),
    plan: "growth",
  },
  scale: {
    variantId: Number(process.env.LEMONSQUEEZY_SCALE_VARIANT_ID),
    plan: "scale",
  },
  ultra: {
    variantId: Number(process.env.LEMONSQUEEZY_ULTRA_VARIANT_ID),
    plan: "ultra",
  },
}
