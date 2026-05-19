-- Enable Row-Level Security on workspace-scoped tables
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE coding_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE github_events ENABLE ROW LEVEL SECURITY;

-- 1. Workspace Members Policy: Allow queries if session user is empty (admin/cron/dev bypass)
-- or if the row's user_id matches the app's current session user.
DROP POLICY IF EXISTS workspace_members_isolation_policy ON workspace_members;
CREATE POLICY workspace_members_isolation_policy ON workspace_members
FOR ALL
USING (
  NULLIF(current_setting('app.current_user_id', true), '') IS NULL OR
  current_setting('app.current_user_id', true) = user_id::text
);

-- 2. Workspace Invites Policy: Allow queries if session user is empty,
-- or if the current user is a member of the workspace being invited to.
DROP POLICY IF EXISTS workspace_invites_isolation_policy ON workspace_invites;
CREATE POLICY workspace_invites_isolation_policy ON workspace_invites
FOR ALL
USING (
  NULLIF(current_setting('app.current_user_id', true), '') IS NULL OR
  EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_members.workspace_id = workspace_invites.workspace_id
    AND workspace_members.user_id::text = current_setting('app.current_user_id', true)
  )
);

-- 3. Coding Sessions Policy: Allow queries if session user is empty,
-- or if the row's user_id matches the app's current session user.
DROP POLICY IF EXISTS coding_sessions_isolation_policy ON coding_sessions;
CREATE POLICY coding_sessions_isolation_policy ON coding_sessions
FOR ALL
USING (
  NULLIF(current_setting('app.current_user_id', true), '') IS NULL OR
  current_setting('app.current_user_id', true) = user_id::text
);

-- 4. GitHub Events Policy: Allow queries if session user is empty,
-- or if the row's user_id matches the app's current session user.
DROP POLICY IF EXISTS github_events_isolation_policy ON github_events;
CREATE POLICY github_events_isolation_policy ON github_events
FOR ALL
USING (
  NULLIF(current_setting('app.current_user_id', true), '') IS NULL OR
  current_setting('app.current_user_id', true) = user_id::text
);
