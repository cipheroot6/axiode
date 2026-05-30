"use server"

import { getSession } from "@/lib/auth/helpers"
import { syncUserGitHub } from "@/lib/github/sync"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError } from "@/lib/errors"
import { db } from "@/lib/db"
import { githubConnections, accounts } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"

export const triggerGitHubSync = safeAction(async () => {
  const session = await getSession()
  const userId = session?.user?.id
  if (!userId) throw new AuthError("Not authenticated")

  await syncUserGitHub(userId)
  revalidatePath("/github")
  revalidatePath("/dashboard")
})

export const disconnectGitHubAccount = safeAction(async () => {
  const session = await getSession()
  const userId = session?.user?.id
  if (!userId) throw new AuthError("Not authenticated")

  // Delete our application integration row
  await db.delete(githubConnections).where(eq(githubConnections.userId, userId))

  // Delete the NextAuth cached OAuth token to ensure the next "Connect" request does a full OAuth flow
  await db
    .delete(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.provider, "github")))

  revalidatePath("/github")
  revalidatePath("/dashboard")
})
