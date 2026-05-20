"use server"

import { getReportData } from "@/lib/db/queries/owner"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { safeAction } from "@/lib/safe-action"
import { ForbiddenError } from "@/lib/errors"
import { db } from "@/lib/db"
import { codingSessions } from "@/lib/db/schema"
import { eq } from "drizzle-orm"

export const fetchReportData = safeAction(async (
  workspaceId: string,
  project: string | null,
  from: Date,
  to: Date,
  userIds: string[] | null
) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  return getReportData(workspaceId, project, from, to, userIds)
})

export const fetchWorkspaceProjects = safeAction(async (workspaceId: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  const rows = await db
    .select({ project: codingSessions.project })
    .from(codingSessions)
    .where(eq(codingSessions.workspaceId, workspaceId))
    .groupBy(codingSessions.project)
    .orderBy(codingSessions.project)

  return rows
    .map((r) => r.project)
    .filter((p): p is string => p !== null && p.trim() !== "")
})
