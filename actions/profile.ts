"use server"

import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { getSession } from "@/lib/auth/helpers"
import { revalidatePath } from "next/cache"

export async function updateProfile(formData: FormData) {
  const session = await getSession()
  if (!session?.user?.id) {
    return { error: "Not authenticated." }
  }

  const name = (formData.get("name") as string)?.trim()

  if (!name) {
    return { error: "Name is required." }
  }

  if (name.length > 100) {
    return { error: "Name must be 100 characters or less." }
  }

  await db
    .update(users)
    .set({ name })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
  return { success: true }
}
