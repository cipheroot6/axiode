"use server"

import { db } from "@/lib/db"
import { workspaces, workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"

export async function joinWorkspace(slug: string, token: string) {
  const session = await getSession()
  if (!session?.user?.id) {
    return { error: "Unauthorized", needsAuth: true }
  }

  const [workspace] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, slug))
    .limit(1)

  if (!workspace) {
    return { error: "Workspace not found" }
  }

  if (workspace.inviteToken !== token) {
    return { error: "Invalid invite link" }
  }

  const existing = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspace.id),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })

  if (existing) {
    return { redirect: "/dashboard" }
  }

  await db.insert(workspaceMembers).values({
    workspaceId: workspace.id,
    userId: session.user.id,
    role: "member",
  })

  revalidatePath("/dashboard")
  return { redirect: "/dashboard" }
}

export async function getWorkspaceBySlug(slug: string, token: string) {
  const [workspace] = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      inviteToken: workspaces.inviteToken,
    })
    .from(workspaces)
    .where(eq(workspaces.slug, slug))
    .limit(1)

  if (!workspace || workspace.inviteToken !== token) return null
  return workspace
}
