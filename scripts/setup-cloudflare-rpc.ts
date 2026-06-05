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
  p_time DOUBLE PRECISION,
  p_category TEXT,
  p_ai_line_changes INT,
  p_human_line_changes INT,
  p_agent TEXT,
  p_entity TEXT,
  p_entity_type TEXT,
  p_is_write BOOLEAN,
  p_line_no INT,
  p_cursor_pos INT,
  p_lines_in_file INT,
  p_plugin TEXT
) RETURNS void AS $$
DECLARE
  latest_session_id UUID;
  latest_ended_at TIMESTAMP;
  v_workspace_id UUID;
  hb_time TIMESTAMP;
  duration_diff INT;
BEGIN
  -- Resolve workspace_id for the user
  SELECT workspace_id INTO v_workspace_id
  FROM workspace_members
  WHERE user_id = p_user_id
  LIMIT 1;

  IF v_workspace_id IS NULL THEN
    RAISE EXCEPTION 'User does not belong to any workspace';
  END IF;

  -- Convert Unix timestamp (seconds) to TIMESTAMP
  hb_time := to_timestamp(p_time);

  -- 1. Find the most recent session for this user and project
  SELECT id, ended_at INTO latest_session_id, latest_ended_at
  FROM coding_sessions
  WHERE user_id = p_user_id 
    AND source = 'ide'
    AND (p_project IS NULL OR project = p_project)
  ORDER BY ended_at DESC
  LIMIT 1;

  -- Calculate difference in seconds
  duration_diff := EXTRACT(EPOCH FROM (hb_time - latest_ended_at));

  -- 2. If a session exists and the heartbeat is within 15 minutes (900 seconds) of the end of the last session, extend it
  IF latest_session_id IS NOT NULL AND duration_diff >= 0 AND duration_diff < 900 THEN
    UPDATE coding_sessions
    SET 
      duration_seconds = duration_seconds + duration_diff,
      ended_at = hb_time,
      language = COALESCE(p_language, language),
      category = COALESCE(p_category, category),
      ai_line_changes = COALESCE(p_ai_line_changes, ai_line_changes),
      human_line_changes = COALESCE(p_human_line_changes, human_line_changes),
      agent = COALESCE(p_agent, agent),
      entity_type = COALESCE(p_entity_type, entity_type),
      is_write = COALESCE(p_is_write, is_write),
      line_no = COALESCE(p_line_no, line_no),
      cursor_pos = COALESCE(p_cursor_pos, cursor_pos),
      lines_in_file = COALESCE(p_lines_in_file, lines_in_file),
      plugin = COALESCE(p_plugin, plugin)
    WHERE id = latest_session_id;
  
  -- 3. Otherwise (gap is too large, or brand new project, or out of order), create a new granular session
  ELSE
    INSERT INTO coding_sessions (
      user_id, workspace_id, project, language, duration_seconds, 
      started_at, ended_at, source, category, ai_line_changes, human_line_changes, 
      agent, entity_type, is_write, line_no, cursor_pos, lines_in_file, plugin
    )
    VALUES (
      p_user_id, 
      v_workspace_id,
      p_project, 
      p_language, 
      0, -- Starts at 0, next heartbeat adds to it
      hb_time, 
      hb_time,
      'ide',
      p_category,
      p_ai_line_changes,
      p_human_line_changes,
      p_agent,
      p_entity_type,
      COALESCE(p_is_write, false),
      p_line_no,
      p_cursor_pos,
      p_lines_in_file,
      p_plugin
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
