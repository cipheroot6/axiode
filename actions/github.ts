"use server"

import { getSession } from "@/lib/auth/helpers"
import { syncUserGitHub } from "@/lib/github/sync"
import { revalidatePath } from "next/cache"

export async function triggerGitHubSync() {
  const session = await getSession()
  if (!session?.user) return { error: "Not authenticated" }

  const userId = session.user.id
  if (!userId) return { error: "Not authenticated" }

  try {
    await syncUserGitHub(userId)
    revalidatePath("/github")
    revalidatePath("/dashboard")
    return { success: true }
  } catch (error) {
    console.error("GitHub sync failed:", error)
    return { error: "GitHub sync failed. Please try again." }
  }
}
