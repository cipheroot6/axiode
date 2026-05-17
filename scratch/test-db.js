/* eslint-disable @typescript-eslint/no-require-imports */
const { neon } = require('@neondatabase/serverless');
const dotenv = require('dotenv');
/* eslint-enable @typescript-eslint/no-require-imports */
dotenv.config({ path: '.env.local' });

async function test() {
  const sql = neon(process.env.DATABASE_URL);
  try {
    const res = await sql`SELECT 1 as result`;
    console.log('Connection successful:', res);
  } catch (err) {
    console.error('Connection failed:', err);
  }
}

test();
