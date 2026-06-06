import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is not set in .env.local");
  process.exit(1);
}
const client = postgres(databaseUrl, { prepare: false });
const db = drizzle(client);

async function main() {
  const result = await client`SELECT * FROM coding_sessions ORDER BY ended_at DESC LIMIT 10`;
  console.log(result);
  process.exit(0);
}
main();
