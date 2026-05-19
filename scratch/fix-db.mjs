import { neon } from '@neondatabase/serverless';
import { config } from 'dotenv';

config({ path: '.env.local' });

async function run() {
  if (process.env.ALLOW_UNSAFE_SCRATCH !== "true") {
    console.error("Error: Executing scratch scripts is disabled. Set ALLOW_UNSAFE_SCRATCH=true to enable.");
    process.exit(1);
  }

  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is missing in .env.local');
    process.exit(1);
  }

  const sql = neon(url);
  try {
    console.log('Adding password column to users table...');
    await sql`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password" text;`;
    console.log('Success!');
  } catch (error) {
    console.error('Failed to add column:', error);
    process.exit(1);
  }
}

run();
