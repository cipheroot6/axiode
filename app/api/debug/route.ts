import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { comparePassword, hashPassword } from "@/lib/auth/password"

import { eq } from "drizzle-orm"

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const email = url.searchParams.get("email") || "elena@foxlightstudio.com"

    const allUsers = await db.select({ email: users.email }).from(users).limit(10)

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1)

    if (!user) {
      return NextResponse.json({ error: "User not found", allUsers })
    }

    const testPassword = "Demo@123"
    const isValid = await comparePassword(testPassword, user.password || "")
    const testHash = await hashPassword(testPassword)

    return NextResponse.json({ 
      user: {
        id: user.id,
        email: user.email,
        passwordHash: user.password,
      },
      testPassword,
      isValid,
      testHash,
      allUsers
    })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
