"use server"

import { getSessionsForExport } from "@/lib/db/queries/analytics"
import { db } from "@/lib/db"
import { workspaces } from "@/lib/db/schema"
import { canExportData } from "@/lib/permissions"
import { eq } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { formatDuration } from "@/lib/utils"
import { safeAction } from "@/lib/safe-action"
import { ForbiddenError, ValidationError } from "@/lib/errors"

export const getExportData = safeAction(async (
  workspaceId: string,
  fromStr: string,
  toStr: string
) => {
  const from = new Date(fromStr)
  const to = new Date(toStr)
  
  if (isNaN(from.getTime()) || isNaN(to.getTime())) {
    throw new ValidationError("Invalid date format provided.")
  }

  const guard = await requireWorkspaceRole(workspaceId)
  if (!guard.success) throw new ForbiddenError(guard.error)
  
  const userId = guard.data.userId

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace?.plan || !canExportData(workspace.plan)) {
    throw new ForbiddenError("Export requires an active DevPulse subscription.")
  }

  const rows = await getSessionsForExport(userId, from, to)

  return rows.map((row) => ({
    project: row.project ?? "Untagged",
    language: row.language ?? "Unknown",
    duration: formatDuration(row.durationSeconds),
    durationSeconds: row.durationSeconds,
    source: row.source,
    notes: row.notes ?? "",
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt.toISOString(),
  }))
})
