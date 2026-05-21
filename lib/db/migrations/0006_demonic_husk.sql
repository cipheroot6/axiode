ALTER TABLE "coding_sessions" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "ai_line_changes" integer;--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "human_line_changes" integer;--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "agent" text;--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "entity_type" text;--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "plugin" text;--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "line_no" integer;--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "cursor_pos" integer;--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "lines_in_file" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "oauth_image" text;