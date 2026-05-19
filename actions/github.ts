"use server"

import { getSession } from "@/lib/auth/helpers"
import { syncUserGitHub } from "@/lib/github/sync"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError } from "@/lib/errors"

export const triggerGitHubSync = safeAction(async () => {
  const session = await getSession()
  const userId = session?.user?.id
  if (!userId) throw new AuthError("Not authenticated")

  await syncUserGitHub(userId)
  revalidatePath("/github")
  revalidatePath("/dashboard")
})
