export type Plan = "basic" | "growth" | "scale" | "enterprise"
export type Role = "primary_owner" | "co_owner" | "developer"
export type SessionSource = "manual" | "github" | "ide"
export type EventType = "push" | "pull_request" | "review"
export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled"

// Re-export existing types
export * from "./db";
export * from "./lemonsqueezy";
// Note: ./github.ts is intentionally NOT re-exported here because it has type name
// conflicts with ./db.ts (GitHubConnection, GitHubEvent). ./db.ts is the canonical source.
