"use server"

import { getReportData } from "@/lib/db/queries/owner"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { safeAction } from "@/lib/safe-action"
import { ForbiddenError } from "@/lib/errors"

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
