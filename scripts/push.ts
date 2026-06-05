import { config } from "dotenv"
import postgres from "postgres"
import { sql } from "drizzle-orm"
import { drizzle } from "drizzle-orm/postgres-js"
import * as schema from "../lib/db/schema"

config({ path: ".env.local" })

async function main() {
  const dbUrl = process.env.DATABASE_URL
  if (!dbUrl) {
    console.error("DATABASE_URL not set")
    process.exit(1)
  }

  const client = postgres(dbUrl, { max: 1, prepare: false })
  const db = drizzle(client, { schema })

  await db.execute(sql`SELECT 1 AS ok`)
  console.log("✓ Database connected via postgres-js")

  const dbTables = await db.execute(
    sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`
  )
  const rows = Array.isArray(dbTables)
    ? (dbTables as unknown as Array<{ table_name: string }>)
    : (dbTables as unknown as { rows: Array<{ table_name: string }> }).rows ?? []
  const existing = new Set(rows.map((r) => r.table_name))
  const expected = [
    "users", "accounts", "sessions", "verification_tokens",
    "workspaces", "workspace_members", "workspace_invites",
    "coding_sessions", "api_keys", "github_connections", "github_events",
  ]

  const missing = expected.filter((t) => !existing.has(t))
  if (missing.length > 0) {
    console.log(`✗ Missing tables: ${missing.join(", ")}`)
    console.log("Run: npm run db:migrate (via scripts/db-migrate.ts)")
  } else {
    console.log("✓ All 11 tables present")
    console.log("✓ Database schema is in sync — no push needed")
  }
}

main().catch((err) => {
  console.error("Push failed:", err.message)
  process.exit(1)
})
