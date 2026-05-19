"use server"

import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq, and } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, ForbiddenError } from "@/lib/errors"

export const updateMemberRole = safeAction(async (formData: FormData) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const targetUserId = formData.get("userId") as string
  const newRole = formData.get("role") as string
  if (!targetUserId || !newRole) {
    throw new ValidationError("Both userId and role fields are required.")
  }
  if (newRole !== "co_owner" && newRole !== "developer") {
    throw new ValidationError("Invalid role provided. Role must be co_owner or developer.")
  }

  const membershipQuery = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })
  if (!membershipQuery) throw new ForbiddenError("You are not part of any workspace.")
  
  const guard = await requireWorkspaceRole(membershipQuery.workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError("Only workspace owners can modify roles.")
  
  const membership = guard.data

  if (targetUserId === membership.userId) {
    throw new ValidationError("You cannot modify your own role.")
  }

  if (membership.role === "co_owner") {
    const targetMembership = await db.query.workspaceMembers.findFirst({
      where: eq(workspaceMembers.userId, targetUserId),
    })
    if (targetMembership?.role === "primary_owner") {
      throw new ForbiddenError("Co-owners cannot modify the primary owner's role.")
    }
  }

  await db
    .update(workspaceMembers)
    .set({ role: newRole })
    .where(
      and(
        eq(workspaceMembers.workspaceId, membership.workspaceId),
        eq(workspaceMembers.userId, targetUserId),
      ),
    )

  revalidatePath("/team/overview")
})
