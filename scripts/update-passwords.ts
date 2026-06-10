import { config } from "dotenv"
import postgres from "postgres"
import { drizzle } from "drizzle-orm/postgres-js"
import { eq } from "drizzle-orm"
import * as schema from "../lib/db/schema"
import { hashPassword } from "../lib/auth/password"

config({ path: ".env.local" })

async function main() {
  const dbUrl = process.env.DATABASE_URL
  if (!dbUrl) { console.error("DATABASE_URL not set"); process.exit(1) }

  const client = postgres(dbUrl, { prepare: false })
  const db = drizzle(client, { schema })

  console.log("Hashing password 'Demo@123' with scrypt...")
  const hashedPassword = await hashPassword("Demo@123")

  console.log("Updating all users...")
  const allUsers = await db.select({ id: schema.users.id }).from(schema.users)
  for (const u of allUsers) {
    await db.update(schema.users)
      .set({ password: hashedPassword })
      .where(eq(schema.users.id, u.id))
  }
  
  console.log(`Updated ${allUsers.length} users with the new scrypt hash!`)
  process.exit(0)
}

main().catch((err) => {
  console.error("Failed:", err)
  process.exit(1)
})
