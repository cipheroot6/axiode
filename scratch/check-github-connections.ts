import dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import * as schema from "../lib/db/schema"
import { decrypt } from "../lib/auth/token-encryption"

async function run() {
  console.log("Checking GitHub Connections...")
  try {
    const url = process.env.DATABASE_URL
    if (!url) {
      console.error("DATABASE_URL is not set in environment")
      return
    }
    const client = postgres(url, { max: 1, prepare: false })
    const db = drizzle(client, { schema })

    const connections = await db.select().from(schema.githubConnections)
    console.log(`Found ${connections.length} connections.`)
    for (const conn of connections) {
      console.log(`\nUser ID: ${conn.userId}`)
      console.log(`Username: ${conn.username}`)
      console.log(`Disconnected: ${conn.disconnected}`)
      console.log(`Last Synced At: ${conn.lastSyncedAt}`)
      console.log(`AccessToken (encrypted): ${conn.accessToken.substring(0, 30)}...`)
      try {
        const decrypted = await decrypt(conn.accessToken)
        console.log(`Decrypted Token starts with: ${decrypted.substring(0, 10)}...`)
        console.log(`Decrypted Token length: ${decrypted.length}`)
      } catch (err) {
        console.error("Failed to decrypt token:", err)
      }
    }
  } catch (error) {
    console.error("Database query failed:", error)
  }
}

run()
