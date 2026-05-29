import { test } from "node:test"
import assert from "node:assert"

import { setMockSession } from "./helpers-mock"
import { setMockWorkspaceMember } from "../db/db-mock"
import { requireWorkspaceRole, invalidateWorkspaceMemberCache } from "./guards"
import { redis } from "@/lib/upstash/redis"

// Cast redis mock helper
const redisMock = redis as unknown as { clear: () => void }

test("requireWorkspaceRole - unauthorized if session does not exist", async () => {
  redisMock.clear()
  setMockSession(null)
  
  const result = await requireWorkspaceRole("workspace-123")
  
  assert.deepStrictEqual(result, {
    success: false,
    error: "Unauthorized",
  })
})

test("requireWorkspaceRole - invalid uuid format validation", async () => {
  redisMock.clear()
  setMockSession({ user: { id: "user-123" } })
  
  const result = await requireWorkspaceRole("invalid-uuid-format")
  
  assert.deepStrictEqual(result, {
    success: false,
    error: "Invalid workspace ID format",
  })
})

test("requireWorkspaceRole - user not in workspace membership", async () => {
  redisMock.clear()
  setMockSession({ user: { id: "user-123" } })
  setMockWorkspaceMember(null)
  
  const workspaceId = "7a7522f1-628b-4a5f-a39c-29ea02674391"
  const result = await requireWorkspaceRole(workspaceId)
  
  assert.deepStrictEqual(result, {
    success: false,
    error: "Unauthorized or insufficient permissions",
  })
})

test("requireWorkspaceRole - success paths map role correctly and caches it", async () => {
  redisMock.clear()
  setMockSession({ user: { id: "user-123" } })
  setMockWorkspaceMember({
    id: "membership-123",
    workspaceId: "7a7522f1-628b-4a5f-a39c-29ea02674391",
    userId: "user-123",
    role: "co_owner",
  })
  
  const workspaceId = "7a7522f1-628b-4a5f-a39c-29ea02674391"
  const result = await requireWorkspaceRole(workspaceId)
  
  assert.deepStrictEqual(result, {
    success: true,
    data: {
      userId: "user-123",
      role: "co_owner",
      workspaceId,
      membershipId: "membership-123",
    },
  })

  // Verify the membership is cached in the mock Redis store
  const cachedVal = await redis.get(`axiode:workspace:${workspaceId}:user:user-123:membership`)
  assert.deepStrictEqual(cachedVal, {
    id: "membership-123",
    role: "co_owner",
  })
})

test("requireWorkspaceRole - prioritizes cache hit over database queries", async () => {
  redisMock.clear()
  setMockSession({ user: { id: "user-123" } })
  
  // Set database to return null (which would fail on a database lookup)
  setMockWorkspaceMember(null)
  
  const workspaceId = "7a7522f1-628b-4a5f-a39c-29ea02674391"
  const cacheKey = `axiode:workspace:${workspaceId}:user:user-123:membership`
  
  // Populate the cache with custom credentials
  await redis.set(cacheKey, { id: "cached-membership-abc", role: "developer" })
  
  // Try querying without allowedRoles
  const result = await requireWorkspaceRole(workspaceId)
  assert.deepStrictEqual(result, {
    success: true,
    data: {
      userId: "user-123",
      role: "developer",
      workspaceId,
      membershipId: "cached-membership-abc",
    },
  })
})

test("invalidateWorkspaceMemberCache - deletes the correct cache key", async () => {
  redisMock.clear()
  const workspaceId = "7a7522f1-628b-4a5f-a39c-29ea02674391"
  const userId = "user-123"
  const cacheKey = `axiode:workspace:${workspaceId}:user:${userId}:membership`
  
  // Set cache key
  await redis.set(cacheKey, { id: "membership-123", role: "developer" })
  
  // Call invalidation
  await invalidateWorkspaceMemberCache(workspaceId, userId)
  
  // Verify key has been removed
  const cachedVal = await redis.get(cacheKey)
  assert.strictEqual(cachedVal, null)
})

test("invalidateWorkspaceMemberCache - retries on Redis deletion failure", async () => {
  redisMock.clear()
  const workspaceId = "7a7522f1-628b-4a5f-a39c-29ea02674391"
  const userId = "user-123"
  const cacheKey = `axiode:workspace:${workspaceId}:user:${userId}:membership`

  await redis.set(cacheKey, { id: "membership-123", role: "developer" })

  // Mock redis.del to fail twice and succeed on the third attempt
  const originalDel = redis.del
  let failCount = 0
  redis.del = async function (key: string): Promise<number> {
    if (key === cacheKey && failCount < 2) {
      failCount++
      throw new Error("Redis connection failure")
    }
    return originalDel.call(this, key)
  }

  try {
    // Call invalidation (which should trigger retries and eventually succeed)
    await invalidateWorkspaceMemberCache(workspaceId, userId)

    // Verify key has been removed after retries
    const cachedVal = await redis.get(cacheKey)
    assert.strictEqual(cachedVal, null)
    assert.strictEqual(failCount, 2) // Confirms it retried twice
  } finally {
    // Restore original del method
    redis.del = originalDel
  }
})
