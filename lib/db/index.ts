import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import * as schema from "./schema"

const queryClient = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 }) // max:1 — Supabase transaction pooler handles multiplexing; one conn per invocation
export const db = drizzle(queryClient, { schema })
