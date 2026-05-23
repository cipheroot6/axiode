ALTER TABLE "workspaces" ALTER COLUMN "plan" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."plan";--> statement-breakpoint
CREATE TYPE "public"."plan" AS ENUM('basic', 'growth', 'scale', 'enterprise');--> statement-breakpoint
ALTER TABLE "workspaces" ALTER COLUMN "plan" SET DATA TYPE "public"."plan" USING "plan"::"public"."plan";--> statement-breakpoint
ALTER TABLE "coding_sessions" ADD COLUMN "is_write" boolean DEFAULT false NOT NULL;