import { test } from "node:test"
import assert from "node:assert/strict"

import {
  canManageMembers,
  canViewTeamAnalytics,
  canUseSso,
  hasPrioritySupport,
  getHistoryDays,
  getMaxDevs,
  getRecommendedPlan,
  isInTrial,
  isTrialExpired,
} from "./permissions"
import { inviteSchema } from "./validations/invite"
import { createWorkspaceSchema } from "./validations/workspace"
import { createSessionSchema } from "./validations/session"

test("permissions - role-based access helpers", () => {
  assert.strictEqual(canManageMembers("primary_owner"), true)
  assert.strictEqual(canManageMembers("co_owner"), true)
  assert.strictEqual(canManageMembers("developer"), false)

  assert.strictEqual(canViewTeamAnalytics("primary_owner"), true)
  assert.strictEqual(canViewTeamAnalytics("co_owner"), true)
  assert.strictEqual(canViewTeamAnalytics("developer"), false)
})

test("permissions - plan limits and feature gating", () => {
  assert.strictEqual(canUseSso("enterprise"), true)
  assert.strictEqual(canUseSso("scale"), false)

  assert.strictEqual(hasPrioritySupport("basic"), false)
  assert.strictEqual(hasPrioritySupport("growth"), true)
  assert.strictEqual(hasPrioritySupport("scale"), true)
  assert.strictEqual(hasPrioritySupport("enterprise"), true)

  assert.strictEqual(getHistoryDays(null), Infinity)
  assert.ok(getHistoryDays("basic") > 0)
  assert.ok(getMaxDevs(null) > 0)
  assert.strictEqual(getRecommendedPlan(1), "basic")
})

test("permissions - trial status helpers", () => {
  const future = new Date(Date.now() + 86_400_000)
  const past = new Date(Date.now() - 86_400_000)

  assert.strictEqual(isInTrial(null), false)
  assert.strictEqual(isInTrial(future), true)
  assert.strictEqual(isInTrial(past), false)

  assert.strictEqual(isTrialExpired(null, null), false)
  assert.strictEqual(isTrialExpired(future, null), false)
  assert.strictEqual(isTrialExpired(past, null), true)
  assert.strictEqual(isTrialExpired(past, "canceled"), true)
  assert.strictEqual(isTrialExpired(past, "active"), false)
})

test("validations - invite and workspace schemas", () => {
  assert.strictEqual(inviteSchema.safeParse({ email: "dev@axiode.dev", role: "developer" }).success, true)
  assert.strictEqual(inviteSchema.safeParse({ email: "not-an-email", role: "developer" }).success, false)
  assert.strictEqual(inviteSchema.safeParse({ email: "dev@axiode.dev", role: "primary_owner" }).success, false)

  assert.strictEqual(createWorkspaceSchema.safeParse({ name: "Axiode", slug: "axiode-team" }).success, true)
  assert.strictEqual(createWorkspaceSchema.safeParse({ name: "Axiode", slug: "Invalid Slug!" }).success, false)
})

test("validations - createSessionSchema enforces time order and duration tolerance", () => {
  const base = {
    workspaceId: "550e8400-e29b-41d4-a716-446655440000",
    project: "axiode",
    language: "TypeScript",
    startedAt: "2026-11-29T10:00:00.000Z",
    endedAt: "2026-11-29T10:10:00.000Z",
    durationSeconds: 600,
  }

  assert.strictEqual(createSessionSchema.safeParse(base).success, true)
  assert.strictEqual(createSessionSchema.safeParse({ ...base, durationSeconds: 604 }).success, true)
  assert.strictEqual(createSessionSchema.safeParse({ ...base, durationSeconds: 610 }).success, false)
  assert.strictEqual(
    createSessionSchema.safeParse({
      ...base,
      startedAt: "2026-11-29T10:15:00.000Z",
      endedAt: "2026-11-29T10:10:00.000Z",
    }).success,
    false
  )
})
