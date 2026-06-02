DROP TABLE "github_connections" CASCADE;--> statement-breakpoint
DROP TABLE "github_events" CASCADE;--> statement-breakpoint
ALTER TABLE "coding_sessions" ALTER COLUMN "source" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "coding_sessions" ALTER COLUMN "source" SET DEFAULT 'manual'::text;--> statement-breakpoint
DROP TYPE "public"."source";--> statement-breakpoint
CREATE TYPE "public"."source" AS ENUM('manual', 'ide');--> statement-breakpoint
ALTER TABLE "coding_sessions" ALTER COLUMN "source" SET DEFAULT 'manual'::"public"."source";--> statement-breakpoint
ALTER TABLE "coding_sessions" ALTER COLUMN "source" SET DATA TYPE "public"."source" USING "source"::"public"."source";--> statement-breakpoint
DROP TYPE "public"."event_type";