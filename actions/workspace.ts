"use server"

import { db } from "@/lib/db"
import { workspaces, workspaceMembers } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { createWorkspaceSchema } from "@/lib/validations/workspace"
import { eq, and } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { randomBytes } from "crypto"
import { addDays } from "date-fns"
import { APP_URL, TRIAL } from "@/lib/constants"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError, ForbiddenError, ConflictError } from "@/lib/errors"

export const updateWorkspaceName = safeAction(async (workspaceId: string, name: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  const trimmed = name.trim()
  if (!trimmed || trimmed.length > 100) {
    throw new ValidationError("Name must be 1-100 characters")
  }

  await db.update(workspaces).set({ name: trimmed }).where(eq(workspaces.id, workspaceId))
  revalidatePath("/workspace")
})

export const createWorkspace = safeAction(async (data: unknown) => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const parsed = createWorkspaceSchema.safeParse(data)
  if (!parsed.success) {
    const errorMsg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
    throw new ValidationError(errorMsg)
  }

  const { name, slug } = parsed.data

  const existing = await db.query.workspaces.findFirst({
    where: eq(workspaces.slug, slug),
  })
  if (existing) throw new ConflictError("Slug already taken")

  const inviteToken = randomBytes(16).toString("hex")

  const [workspace] = await db
    .insert(workspaces)
    .values({
      name,
      slug,
      inviteToken,
      trialEndsAt: addDays(new Date(), TRIAL.durationDays),
    })
    .returning()

  if (!workspace?.id) throw new ValidationError("Failed to create workspace")

  await db.insert(workspaceMembers).values({
    workspaceId: workspace.id,
    userId: session.user.id,
    role: "primary_owner",
  })

  revalidatePath("/dashboard")
  return {
    inviteLink: `${APP_URL}/join/${workspace.slug}?t=${workspace.inviteToken}`,
  }
})

export const removeMember = safeAction(async (workspaceId: string, userId: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  if (userId === guard.data.userId) {
    throw new ValidationError("Cannot remove yourself")
  }

  await db
    .delete(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )

  revalidatePath("/team/members")
})
