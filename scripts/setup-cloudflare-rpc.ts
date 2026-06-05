import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set in .env.local");
  process.exit(1);
}

const client = postgres(process.env.DATABASE_URL, { prepare: false });
const db = drizzle(client);

async function main() {
  console.log("Setting up Supabase RPC log_heartbeat...");

  const sql = `
CREATE OR REPLACE FUNCTION log_heartbeat(
  p_user_id UUID,
  p_project TEXT,
  p_language TEXT,
  p_duration_seconds INT
) RETURNS void AS $$
DECLARE
  latest_session_id UUID;
  latest_ended_at TIMESTAMP;
  v_workspace_id UUID;
BEGIN
  -- Resolve workspace_id for the user
  SELECT workspace_id INTO v_workspace_id
  FROM workspace_members
  WHERE user_id = p_user_id
  LIMIT 1;

  IF v_workspace_id IS NULL THEN
    RAISE EXCEPTION 'User does not belong to any workspace';
  END IF;

  -- 1. Find the most recent session for this user and project
  SELECT id, ended_at INTO latest_session_id, latest_ended_at
  FROM coding_sessions
  WHERE user_id = p_user_id AND project = p_project AND source = 'ide'
  ORDER BY ended_at DESC
  LIMIT 1;

  -- 2. If a session exists and ended less than 15 minutes (900 seconds) ago, extend it
  IF latest_session_id IS NOT NULL AND (EXTRACT(EPOCH FROM (NOW() - latest_ended_at)) < 900) THEN
    UPDATE coding_sessions
    SET 
      duration_seconds = duration_seconds + p_duration_seconds,
      ended_at = NOW()
    WHERE id = latest_session_id;
  
  -- 3. Otherwise (gap is too large, or brand new project), create a new granular session
  ELSE
    INSERT INTO coding_sessions (user_id, workspace_id, project, language, duration_seconds, started_at, ended_at, source)
    VALUES (
      p_user_id, 
      v_workspace_id,
      p_project, 
      p_language, 
      p_duration_seconds, 
      NOW() - MAKE_INTERVAL(secs := p_duration_seconds), 
      NOW(),
      'ide'
    );
  END IF;
END;
$$ LANGUAGE plpgsql;
  `;

  try {
    await db.execute(sql);
    console.log("Successfully created log_heartbeat RPC function!");
  } catch (err) {
    console.error("Error creating RPC:", err);
  } finally {
    await client.end();
  }
}

main();
