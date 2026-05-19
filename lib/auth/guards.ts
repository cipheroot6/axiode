import { getSession } from "@/lib/auth/helpers"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { z } from "zod"
import type { Role } from "@/types"
import { redis } from "@/lib/upstash/redis"

export type GuardResult<T> = { success: true; data: T } | { success: false; error: string }

/**
 * Invalidates the cached workspace membership for a user.
 */
export async function invalidateWorkspaceMemberCache(workspaceId: string, userId: string): Promise<void> {
  const cacheKey = `devpulse:workspace:${workspaceId}:user:${userId}:membership`
  const roleCacheKey = `devpulse:user:${userId}:active-role`
  const wsRoleCacheKey = `devpulse:user:${userId}:workspace:${workspaceId}:role`
  const wsCacheKey = `devpulse:user:${userId}:workspaceId`
  try {
    await Promise.all([
      redis.del(cacheKey),
      redis.del(roleCacheKey),
      redis.del(wsRoleCacheKey),
      redis.del(wsCacheKey),
    ])
  } catch (err) {
    console.error("Failed to invalidate workspace member cache in Redis:", err)
  }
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
  const cacheKey = `devpulse:workspace:${workspaceId}:user:${userId}:membership`
  let cached: { id: string; role: Role } | null = null

  try {
    cached = await redis.get<{ id: string; role: Role }>(cacheKey)
  } catch (err) {
    console.error("Failed to retrieve cached membership from Redis, falling back to database:", err)
  }

  if (cached) {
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
    where: allowedRoles && allowedRoles.length > 0
      ? and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, userId),
          inArray(workspaceMembers.role, allowedRoles)
        )
      : and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, userId)
        ),
  })

  if (!membership) {
    return { success: false, error: "Unauthorized or insufficient permissions" }
  }

  // 3. Populate cache in Redis (TTL: 1 hour)
  try {
    await redis.set(cacheKey, { id: membership.id, role: membership.role as Role }, { ex: 3600 })
  } catch (err) {
    console.error("Failed to set cached membership in Redis:", err)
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
