import { getSession } from "@/lib/auth/helpers"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { z } from "zod"
import type { Role } from "@/types"
import { redis } from "@/lib/upstash/redis"

export type GuardResult<T> = { success: true; data: T } | { success: false; error: string }

async function retryRedisDel(key: string, retries = 3, delayMs = 100): Promise<void> {
  for (let i = 0; i < retries; i++) {
    try {
      await redis.del(key)
      return
    } catch (err) {
      if (i === retries - 1) throw err
      await new Promise((resolve) => setTimeout(resolve, delayMs * Math.pow(2, i)))
    }
  }
}

/**
 * Invalidates the cached workspace membership for a user.
 */
export async function invalidateWorkspaceMemberCache(workspaceId: string, userId: string): Promise<void> {
  const cacheKey = `axiode:workspace:${workspaceId}:user:${userId}:membership`
  const roleCacheKey = `axiode:user:${userId}:active-role`
  const wsRoleCacheKey = `axiode:user:${userId}:workspace:${workspaceId}:role`
  const wsCacheKey = `axiode:user:${userId}:workspaceId`

  const keys = [cacheKey, roleCacheKey, wsRoleCacheKey, wsCacheKey]

  await Promise.all(
    keys.map((key) =>
      retryRedisDel(key).catch((err) => {
        console.error(`Failed to invalidate key ${key} in Redis after retries:`, err)
      })
    )
  )
}

/**
 * Validates the session and ensures the user is a member of the workspace with the required role.
 * Useful for drying up Server Actions.
 */
export async function requireWorkspaceRole(
  workspaceId: string,
  allowedRoles?: Role[]
): Promise<
  GuardResult<{
    userId: string;
    role: Role;
    workspaceId: string;
    membershipId: string;
  }>
> {
  const session = await getSession()
  const userId = session?.user?.id
  
  if (!userId) {
    return { success: false, error: "Unauthorized" }
  }

  const parsedUuid = z.string().uuid().safeParse(workspaceId)
  if (!parsedUuid.success) {
    return { success: false, error: "Invalid workspace ID format" }
  }

  // 1. Try fetching membership from Redis Cache
  const cacheKey = `axiode:workspace:${workspaceId}:user:${userId}:membership`
  let cached: { id: string; role: Role } | null = null

  try {
    cached = await redis.get<{ id: string; role: Role }>(cacheKey)
  } catch (err) {
    console.error("Failed to retrieve cached membership from Redis, falling back to database:", err)
  }

  if (cached) {
    // If negative authorization cache hit (sentinel found), reject early without DB hits
    if (cached.id === "none" || cached.role === "none" as Role) {
      return { success: false, error: "Unauthorized or insufficient permissions" }
    }

    const hasAccess = !allowedRoles || allowedRoles.length === 0 || allowedRoles.includes(cached.role)
    if (hasAccess) {
      return {
        success: true,
        data: {
          userId,
          role: cached.role,
          workspaceId,
          membershipId: cached.id,
        },
      }
    } else {
      return { success: false, error: "Unauthorized or insufficient permissions" }
    }
  }

  // 2. Cache Miss: Fetch from PostgreSQL database
  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, userId)
    ),
  })

  if (!membership) {
    // Cache the negative result in Redis (5-minute negative TTL)
    try {
      await redis.set(cacheKey, { id: "none", role: "none" }, { ex: 300 })
    } catch (err) {
      console.error("Failed to set negative cached membership in Redis:", err)
    }
    return { success: false, error: "Unauthorized or insufficient permissions" }
  }

  // 3. Populate cache in Redis (TTL: 1 hour)
  try {
    await redis.set(cacheKey, { id: membership.id, role: membership.role as Role }, { ex: 3600 })
  } catch (err) {
    console.error("Failed to set cached membership in Redis:", err)
  }

  // 4. Perform memory role authorization check
  const hasAccess = !allowedRoles || allowedRoles.length === 0 || allowedRoles.includes(membership.role as Role)
  if (!hasAccess) {
    return { success: false, error: "Unauthorized or insufficient permissions" }
  }

  return {
    success: true,
    data: {
      userId,
      role: membership.role as Role,
      workspaceId,
      membershipId: membership.id,
    },
  }
}
