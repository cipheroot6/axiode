"use server"

import { PLANS } from "@/lib/constants"
import { db } from "@/lib/db"
import { workspaces } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import type { Plan } from "@/types"
import { safeAction } from "@/lib/safe-action"
import { AuthError, NotFoundError, ValidationError, ForbiddenError } from "@/lib/errors"

export const createCheckoutSession = safeAction(async (workspaceId: string, planKey: Plan) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  const user = (await getSession())?.user
  if (!user) throw new AuthError("Not authenticated")

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace) throw new NotFoundError("Workspace not found")

  const planData = Object.entries(PLANS).find(([key]) => key === planKey)
  if (!planData) {
    throw new ValidationError("Invalid plan selected")
  }

  // Mock checkout: activate the selected plan directly without charging a card.
  await db
    .update(workspaces)
    .set({
      plan: planKey,
      subscriptionStatus: "active",
      lsSubscriptionId: workspace.lsSubscriptionId ?? `mock_sub_${workspaceId.slice(0, 8)}`,
      lsCustomerId: workspace.lsCustomerId ?? `mock_cust_${user.id.slice(0, 8)}`,
    })
    .where(eq(workspaces.id, workspaceId))

  revalidatePath("/billing")
  revalidatePath("/dashboard")
  revalidatePath("/team/overview")

  redirect("/billing?success=true")
})

export const openCustomerPortal = safeAction(async (workspaceId: string) => {
  const guard = await requireWorkspaceRole(workspaceId)
  if (!guard.success) throw new ForbiddenError(guard.error)

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace?.lsSubscriptionId) throw new ValidationError("No subscription found")

  redirect("/billing?portal=mock")
})

export const cancelMockSubscription = safeAction(async (workspaceId: string) => {
  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner"])
  if (!guard.success) throw new ForbiddenError(guard.error)

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace) throw new NotFoundError("Workspace not found")

  await db
    .update(workspaces)
    .set({
      subscriptionStatus: "canceled",
    })
    .where(eq(workspaces.id, workspaceId))

  revalidatePath("/billing")
  revalidatePath("/dashboard")
  revalidatePath("/team/overview")

  redirect("/billing?canceled=true")
})
