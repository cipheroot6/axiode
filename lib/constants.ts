export const APP_NAME = "DevPulse";
export const APP_DESCRIPTION = "Developer productivity tracker";
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const GITHUB_SYNC_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

export const PLANS = {
  free: {
    name: "Starter",
    price: 0,
    maxMembers: 1,
    historyDays: 14,        // Short window creates upgrade urgency
    trial: false,
    stripePriceId: null,
  },
  freelancer: {
    name: "Freelancer",
    price: 15,
    maxMembers: 1,
    historyDays: Infinity,
    trial: false,           // Freelancers need exports, not trials
    stripePriceId: process.env.STRIPE_FREELANCER_PRICE_ID,
  },
  agency: {
    name: "Agency",
    basePrice: 49,          // flat $49 covers first 5 seats
    perSeatPrice: 10,       // $10/month for each seat over 5
    includedSeats: 5,
    historyDays: Infinity,
    trial: true,
    trialDays: 14,          // Managers need time to invite their team
    stripePriceId: process.env.STRIPE_AGENCY_BASE_PRICE_ID,
    stripePerSeatPriceId: process.env.STRIPE_AGENCY_PER_SEAT_PRICE_ID,
  },
} as const

export const ROLES = {
  owner: "owner",
  member: "member",
  viewer: "viewer",
} as const
