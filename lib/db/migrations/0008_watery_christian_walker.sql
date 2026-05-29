ALTER TABLE "github_events" DROP CONSTRAINT "github_events_workspace_id_workspaces_id_fk";
--> statement-breakpoint
ALTER TABLE "github_events" DROP COLUMN "workspace_id";