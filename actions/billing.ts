"use server"

import { createCheckout, configureLemonSqueezy } from "@/lib/lemonsqueezy/client"
import { LS_PLANS } from "@/lib/lemonsqueezy/plans"
import { db } from "@/lib/db"
import { workspaces } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { eq } from "drizzle-orm"
import { redirect } from "next/navigation"
import type { Plan } from "@/types"

export async function createCheckoutSession(workspaceId: string, planKey: Plan) {
  const session = await getSession()
  const user = session?.user
  if (!user?.id) return { error: "Not authenticated" }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace) return { error: "Workspace not found" }

  configureLemonSqueezy()

  const plan = LS_PLANS[planKey]

  if (!plan.variantId || isNaN(plan.variantId)) {
    return { error: "Billing not configured — missing variant ID" }
  }

  const storeId = process.env.LEMONSQUEEZY_STORE_ID
  if (!storeId) return { error: "Billing not configured — missing store ID" }

  const checkout = await createCheckout(
    storeId,
    String(plan.variantId),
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
  if (!checkoutUrl) return { error: "Failed to create checkout" }

  redirect(checkoutUrl)
}

export async function openCustomerPortal(workspaceId: string) {
  const session = await getSession()
  if (!session?.user) return { error: "Not authenticated" }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace?.lsSubscriptionId) return { error: "No subscription found" }

  configureLemonSqueezy()

  const { getSubscription } = await import("@/lib/lemonsqueezy/client")
  const sub = await getSubscription(workspace.lsSubscriptionId)
  const portalUrl = sub.data?.data?.attributes?.urls?.customer_portal

  if (!portalUrl) return { error: "No portal URL" }

  redirect(portalUrl)
}
