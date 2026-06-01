import { drizzle } from "drizzle-orm/neon-http"
import { neon, neonConfig } from "@neondatabase/serverless"
import * as schema from "./schema"

// Retry with exponential backoff on transient Neon connection failures
// The HTTP driver uses fetch() which can fail intermittently during Neon cold-starts or brief network glitches
const originalFetch = globalThis.fetch.bind(globalThis)
neonConfig.fetchFunction = async (...args: Parameters<typeof fetch>): Promise<Response> => {
  let lastError: unknown
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await originalFetch(...args)
      if (!response.ok && response.status >= 500) {
        const errorText = await response.text()
        throw new Error(`HTTP ${response.status}: ${errorText}`)
      }
      return response
    } catch (err) {
      lastError = err
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt))
      }
    }
  }
  throw lastError
}

const sql = neon(process.env.DATABASE_URL!)
export const db = drizzle(sql, { schema })
