import { getSession } from "@/lib/auth/helpers"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { z } from "zod"
import type { Role } from "@/types"

export type GuardResult<T> = { success: true; data: T } | { success: false; error: string }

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
