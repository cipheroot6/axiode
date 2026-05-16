ALTER TABLE "workspaces" ALTER COLUMN "plan" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."plan";--> statement-breakpoint
CREATE TYPE "public"."plan" AS ENUM('basic', 'growth', 'scale', 'ultra');--> statement-breakpoint
ALTER TABLE "workspaces" ALTER COLUMN "plan" SET DATA TYPE "public"."plan" USING "plan"::"public"."plan";--> statement-breakpoint
ALTER TABLE "workspaces" ALTER COLUMN "plan" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "workspaces" ALTER COLUMN "plan" DROP NOT NULL;