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

export const getOrCreateApiKey = safeAction(async () => {
  const session = await getSession()
  if (!session?.user?.id) throw new AuthError()

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
    columns: { apiKey: true, apiKeyLastUsedAt: true },
  })

  if (user?.apiKey) {
    return { 
      rawKey: user.apiKey, 
      lastUsedAt: user.apiKeyLastUsedAt 
    }
  }

  const newKey = `axiode_${randomUUID()}`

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
  }

  const newKey = `axiode_${randomUUID()}`

  await db
    .update(users)
    .set({ apiKey: newKey, apiKeyLastUsedAt: null })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
  return { rawKey: newKey }
})
