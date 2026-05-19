import arcjet, {
  shield,
  detectBot,
  tokenBucket,
  slidingWindow,
} from "@arcjet/next";

const isDev = process.env.NODE_ENV === "development";

export const ajBase = arcjet({
  key: process.env.ARCJET_KEY!,
  rules: [
    // Use dynamic mode for shield: DRY_RUN in dev, LIVE in prod
    shield({ mode: isDev ? "DRY_RUN" : "LIVE" }),
    detectBot({
      mode: isDev ? "DRY_RUN" : "LIVE",
      allow: ["CATEGORY:SEARCH_ENGINE"],
    }),
  ],
});

// For general pages: loose limit
export const aj = ajBase.withRule(
  tokenBucket({
    mode: "LIVE",
    refillRate: 40,
    interval: 10,
    capacity: 200,
  }),
);

// For auth pages: increased limit to account for legitimate redirects
export const ajAuth = ajBase.withRule(
  slidingWindow({
    mode: "LIVE",
    interval: 60, // 60 seconds
    max: 60, // increased from 20 to account for redirects
  }),
);
