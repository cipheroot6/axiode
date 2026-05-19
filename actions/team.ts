"use server"

import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq, and } from "drizzle-orm"
import { requireWorkspaceRole, invalidateWorkspaceMemberCache } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, ForbiddenError } from "@/lib/errors"

export const updateMemberRole = safeAction(async (formData: FormData) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const workspaceId = formData.get("workspaceId") as string
  const targetUserId = formData.get("userId") as string
  const newRole = formData.get("role") as string

  if (!workspaceId || !targetUserId || !newRole) {
    throw new ValidationError("workspaceId, userId, and role fields are required.")
  }
  if (newRole !== "co_owner" && newRole !== "developer") {
    throw new ValidationError("Invalid role provided. Role must be co_owner or developer.")
  }

  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)
  
  const membership = guard.data

  if (targetUserId === membership.userId) {
    throw new ValidationError("You cannot modify your own role.")
  }

  if (membership.role === "co_owner") {
    const targetMembership = await db.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, targetUserId)
      ),
    })
    if (targetMembership?.role === "primary_owner" || targetMembership?.role === "co_owner") {
      throw new ForbiddenError("Co-owners cannot modify the role of the primary owner or other co-owners.")
    }
  }

  await db
    .update(workspaceMembers)
    .set({ role: newRole })
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, targetUserId),
      ),
    )

  await invalidateWorkspaceMemberCache(workspaceId, targetUserId)

  revalidatePath("/team/overview")
})
