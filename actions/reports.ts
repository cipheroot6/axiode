"use server"

import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { getReportData } from "@/lib/db/queries/owner"
import { eq, and } from "drizzle-orm"

export async function fetchReportData(
  workspaceId: string,
  project: string | null,
  from: Date,
  to: Date,
  userIds: string[] | null
) {
  const session = await getSession()
  if (!session?.user?.id) throw new Error("Unauthorized")

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (!membership || (membership.role !== "primary_owner" && membership.role !== "co_owner")) throw new Error("Unauthorized")

  return getReportData(workspaceId, project, from, to, userIds)
}
