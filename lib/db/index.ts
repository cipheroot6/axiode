import { drizzle } from "drizzle-orm/neon-http"
import { neon, neonConfig } from "@neondatabase/serverless"
import * as schema from "./schema"

// Retry with exponential backoff on transient Neon connection failures
// The HTTP driver uses fetch() which can fail intermittently during Neon cold-starts or brief network glitches
const originalFetch = globalThis.fetch.bind(globalThis)
neonConfig.fetchFunction = async (...args: Parameters<typeof fetch>): Promise<Response> => {
  let lastError: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await originalFetch(...args)
    } catch (err) {
      lastError = err
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt))
      }
    }
  }
  throw lastError
}

const sql = neon(process.env.DATABASE_URL!)
export const db = drizzle(sql, { schema })
