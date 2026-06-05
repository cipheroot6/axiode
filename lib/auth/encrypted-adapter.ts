import { DrizzleAdapter } from "@auth/drizzle-adapter"
import type { Adapter } from "@auth/core/adapters"
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js"
import { encrypt } from "./token-encryption"
import * as schema from "@/lib/db/schema"
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core"

export function EncryptedDrizzleAdapter(
  db: PostgresJsDatabase<typeof schema>,
  tables: {
    usersTable: typeof schema.users
    accountsTable: typeof schema.accounts
    sessionsTable: typeof schema.sessions
    verificationTokensTable: typeof schema.verificationTokens
  }
): Adapter {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const base = DrizzleAdapter(
    db as unknown as PgDatabase<PgQueryResultHKT, any>,
    tables as any
  )
  /* eslint-enable @typescript-eslint/no-explicit-any */

  return {
    ...base,
    async linkAccount(account) {
      const encrypted = { ...account }
      if (encrypted.access_token) {
        encrypted.access_token = await encrypt(encrypted.access_token)
      }
      if (encrypted.refresh_token) {
        encrypted.refresh_token = await encrypt(encrypted.refresh_token)
      }
      if (encrypted.id_token) {
        encrypted.id_token = await encrypt(encrypted.id_token)
      }
      return void (await base.linkAccount!(encrypted))
    },
  }
}
