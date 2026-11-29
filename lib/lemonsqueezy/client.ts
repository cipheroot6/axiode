// Mock billing client — simulates subscription actions locally without real payment API calls.

export function configureLemonSqueezy() {
  // No-op in mock billing mode
}

export async function createCheckout(
  _storeId: string,
  _variantId: string,
  options?: { productOptions?: { redirectUrl?: string } }
) {
  return {
    data: {
      data: {
        attributes: {
          url: options?.productOptions?.redirectUrl ?? "/billing?success=true",
        },
      },
    },
  }
}

export async function getSubscription(subscriptionId: string) {
  return {
    data: {
      data: {
        id: subscriptionId,
        attributes: {
          urls: {
            customer_portal: "/billing?portal=mock",
          },
        },
      },
    },
  }
}

export async function updateSubscription(subscriptionId: string) {
  return { data: { data: { id: subscriptionId } } }
}

export async function cancelSubscription(subscriptionId: string) {
  return { data: { data: { id: subscriptionId } } }
}
