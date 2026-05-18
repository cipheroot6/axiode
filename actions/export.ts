"use server"

import { getSession } from "@/lib/auth/helpers"
import { getSessionsForExport } from "@/lib/db/queries/analytics"
import { db } from "@/lib/db"
import { workspaces, workspaceMembers } from "@/lib/db/schema"
import { canExportData } from "@/lib/permissions"
import { eq, and } from "drizzle-orm"
import { formatDuration } from "@/lib/utils"

export async function getExportData(
  workspaceId: string,
  fromStr: string,
  toStr: string
) {
  const from = new Date(fromStr)
  const to = new Date(toStr)
  const session = await getSession()
  const userId = session?.user?.id
  if (!userId) return { error: "Not authenticated" }

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, userId)
    ),
  })
  if (!membership) return { error: "Unauthorized" }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace?.plan || !canExportData(workspace.plan)) {
    return { error: "Export requires an active DevPulse subscription." }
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
}
