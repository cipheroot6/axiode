"use server"

import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { getSession } from "@/lib/auth/helpers"
import { revalidatePath } from "next/cache"
import { safeAction } from "@/lib/safe-action"
import { AuthError, ValidationError } from "@/lib/errors"

export const updateProfile = safeAction(async (formData: FormData) => {
  const session = await getSession()
  if (!session?.user?.id) {
    throw new AuthError("Not authenticated.")
  }

  const name = (formData.get("name") as string)?.trim()

  if (!name) {
    throw new ValidationError("Name is required.")
  }

  if (name.length > 100) {
    throw new ValidationError("Name must be 100 characters or less.")
  }

  await db
    .update(users)
    .set({ name })
    .where(eq(users.id, session.user.id))

  revalidatePath("/settings")
})
