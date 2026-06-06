"use server"

import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { hashPassword } from "@/lib/auth/password"
import { safeAction } from "@/lib/safe-action"
import { ValidationError, ConflictError } from "@/lib/errors"
import { rateLimitByKey } from "@/lib/rate-limit"
import { headers } from "next/headers"

export const signup = safeAction(async (formData: FormData) => {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for") || "unknown"
  await rateLimitByKey(`action:signup:${ip}`, 5, 3600)
  const email = (formData.get("email") as string)?.trim().toLowerCase()
  const password = formData.get("password") as string
  const name = (formData.get("name") as string)?.trim() || email?.split("@")[0] || "User"

  if (!email || !password) {
    throw new ValidationError("Email and password are required.")
  }

  if (password.length < 8) {
    throw new ValidationError("Password must be at least 8 characters.")
  }
  if (password.length > 128) {
    throw new ValidationError("Password must be less than 128 characters.")
  }
  if (!/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new ValidationError("Password must contain an uppercase letter, a number, and a special character.")
  }

  // Hash password unconditionally first to prevent timing oracle side-channel attacks
  const hashedPassword = await hashPassword(password)

  // Check if user already exists
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1)

  if (existing) {
    throw new ConflictError("An account with this email address already exists.")
  }

  await db.insert(users).values({
    name,
    email,
    password: hashedPassword,
  })
}, "signup")
