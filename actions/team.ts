"use server"

import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq, and } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"

export async function updateMemberRole(formData: FormData) {
  const session = await getSession()
  if (!session?.user?.id) return

  const targetUserId = formData.get("userId") as string
  const newRole = formData.get("role") as string
  if (!targetUserId || !newRole) return
  if (newRole !== "co_owner" && newRole !== "developer") return

  const membershipQuery = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })
  if (!membershipQuery) return
  
  const guard = await requireWorkspaceRole(membershipQuery.workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) return
  
  const membership = guard.data

  if (targetUserId === membership.userId) return

  if (membership.role === "co_owner") {
    const targetMembership = await db.query.workspaceMembers.findFirst({
      where: eq(workspaceMembers.userId, targetUserId),
    })
    if (targetMembership?.role === "primary_owner") return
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
}
