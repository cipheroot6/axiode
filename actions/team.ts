"use server"

import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"

export async function updateMemberRole(formData: FormData) {
  const session = await getSession()
  if (!session?.user?.id) return

  const targetUserId = formData.get("userId") as string
  const newRole = formData.get("role") as string
  if (!targetUserId || !newRole) return
  if (newRole !== "co_owner" && newRole !== "developer") return

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })
  if (!membership) return
  if (membership.role !== "primary_owner" && membership.role !== "co_owner") return
  if (targetUserId === session.user.id) return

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
