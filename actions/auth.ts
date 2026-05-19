"use server"

import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import bcrypt from "bcryptjs"
import { safeAction } from "@/lib/safe-action"
import { ValidationError, ConflictError } from "@/lib/errors"

export const signup = safeAction(async (formData: FormData) => {
  const email = (formData.get("email") as string)?.trim().toLowerCase()
  const password = formData.get("password") as string
  const name = (formData.get("name") as string)?.trim() || email?.split("@")[0] || "User"

  if (!email || !password) {
    throw new ValidationError("Email and password are required.")
  }

  if (password.length < 8) {
    throw new ValidationError("Password must be at least 8 characters.")
  }

  // Check if user already exists
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1)

  if (existing) {
    throw new ConflictError("An account with this email already exists.")
  }

  // Hash password and create user
  const hashedPassword = await bcrypt.hash(password, 12)

  await db.insert(users).values({
    name,
    email,
    password: hashedPassword,
  })
})
