"use server"

import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { getSession } from "@/lib/auth/helpers"
import { randomUUID } from "crypto"
import { hashKey } from "@/lib/auth/api-keys"
import { eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError } from "@/lib/errors"
import { redis } from "@/lib/upstash/redis"

export const syncExistingApiKey = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.id) return { success: false }

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
    columns: { apiKey: true },
  })

  if (user?.apiKey) {
    if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_KV_NAMESPACE_ID) {
      try {
        const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${process.env.CLOUDFLARE_KV_NAMESPACE_ID}/values/${user.apiKey}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`
          },
          body: session.user.id
        });
        if (!response.ok) {
          console.error(`Failed to sync existing API key to Cloudflare KV: ${await response.text()}`);
        }
      } catch (err) {
        console.error("Failed to sync existing API key to Cloudflare KV:", err);
      }
    }
  }
  return { success: true }
})

export const getOrCreateApiKey = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
    columns: { apiKey: true, apiKeyLastUsedAt: true },
  })

  if (user?.apiKey) {
    // Sync existing key to Cloudflare KV to ensure edge compatibility
    if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_KV_NAMESPACE_ID) {
      try {
        const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${process.env.CLOUDFLARE_KV_NAMESPACE_ID}/values/${user.apiKey}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`
          },
          body: session.user.id
        });
        if (!response.ok) {
          console.error(`Failed to sync existing API key to Cloudflare KV: ${await response.text()}`);
        }
      } catch (err) {
        console.error("Failed to sync existing API key to Cloudflare KV:", err);
      }
    }

    return { 
      rawKey: user.apiKey, 
      lastUsedAt: user.apiKeyLastUsedAt 
    }
  }

  const newKey = `axiode_${randomUUID()}`

  // Sync to Cloudflare KV
  if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_KV_NAMESPACE_ID) {
    try {
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${process.env.CLOUDFLARE_KV_NAMESPACE_ID}/values/${newKey}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`
        },
        body: session.user.id
      });
      if (!response.ok) {
        throw new Error(`Cloudflare KV sync failed: ${await response.text()}`);
      }
    } catch (err) {
      console.error("Failed to sync API key to Cloudflare KV:", err);
      throw new Error("Failed to provision API key at the edge. Please try again.");
    }
  }

  await db
    .update(users)
    .set({ apiKey: newKey })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
  return { rawKey: newKey, lastUsedAt: null }
})

export const rotateApiKey = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
    columns: { apiKey: true },
  })

  if (user?.apiKey) {
    const oldCacheKey = `axiode:apikey:${hashKey(user.apiKey)}`
    await redis.del(oldCacheKey).catch(() => null)

    // Delete old key from Cloudflare KV
    if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_KV_NAMESPACE_ID) {
      try {
        await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${process.env.CLOUDFLARE_KV_NAMESPACE_ID}/values/${user.apiKey}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`
          }
        });
      } catch (err) {
        console.error("Failed to delete old API key from Cloudflare KV:", err);
      }
    }
  }

  const newKey = `axiode_${randomUUID()}`

  // Sync to Cloudflare KV
  if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_KV_NAMESPACE_ID) {
    try {
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${process.env.CLOUDFLARE_KV_NAMESPACE_ID}/values/${newKey}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`
        },
        body: session.user.id
      });
      if (!response.ok) {
        throw new Error(`Cloudflare KV sync failed: ${await response.text()}`);
      }
    } catch (err) {
      console.error("Failed to sync API key to Cloudflare KV:", err);
      throw new Error("Failed to provision API key at the edge. Please try again.");
    }
  }

  await db
    .update(users)
    .set({ apiKey: newKey, apiKeyLastUsedAt: null })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
  return { rawKey: newKey }
})
