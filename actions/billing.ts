"use server"

import { createCheckout, configureLemonSqueezy } from "@/lib/lemonsqueezy/client"
import { PLANS } from "@/lib/constants"
import { db } from "@/lib/db"
import { workspaces } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq } from "drizzle-orm"
import { requireWorkspaceRole } from "@/lib/auth/guards"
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

  configureLemonSqueezy()

  const planData = Object.entries(PLANS).find(([key]) => key === planKey)
  if (!planData) {
    throw new ValidationError("Invalid plan selected")
  }
  const variantId = Number(planData[1].variantId)

  if (!variantId || isNaN(variantId)) {
    throw new ValidationError("Billing not configured — missing variant ID")
  }

  const storeId = process.env.LEMONSQUEEZY_STORE_ID
  if (!storeId) throw new ValidationError("Billing not configured — missing store ID")

  const checkout = await createCheckout(
    storeId,
    String(variantId),
    {
      checkoutData: {
        email: user.email ?? undefined,
        custom: {
          workspaceId,
          plan: planKey,
          userId: user.id,
        },
      },
      productOptions: {
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/billing?success=true`,
      },
    }
  )

  const checkoutUrl = checkout.data?.data?.attributes?.url
  if (!checkoutUrl) throw new ValidationError("Failed to create checkout")

  redirect(checkoutUrl)
})

export const openCustomerPortal = safeAction(async (workspaceId: string) => {
  const guard = await requireWorkspaceRole(workspaceId)
  if (!guard.success) throw new ForbiddenError(guard.error)

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace?.lsSubscriptionId) throw new ValidationError("No subscription found")

  configureLemonSqueezy()

  const { getSubscription } = await import("@/lib/lemonsqueezy/client")
  const sub = await getSubscription(workspace.lsSubscriptionId)
  const portalUrl = sub.data?.data?.attributes?.urls?.customer_portal

  if (!portalUrl) throw new ValidationError("No portal URL found")

  redirect(portalUrl)
})

// Quick helper to allow clean imports in billing
