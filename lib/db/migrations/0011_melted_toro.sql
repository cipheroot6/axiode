DROP INDEX "github_events_user_sha_idx";--> statement-breakpoint
ALTER TABLE "verification_tokens" DROP CONSTRAINT "verification_tokens_identifier_token_pk";--> statement-breakpoint
ALTER TABLE "verification_tokens" ADD CONSTRAINT "verification_tokens_identifier_token_purpose_pk" PRIMARY KEY("identifier","token","purpose");--> statement-breakpoint
ALTER TABLE "verification_tokens" ADD COLUMN "purpose" text DEFAULT 'email-verify' NOT NULL;--> statement-breakpoint
CREATE INDEX "workspace_invites_workspace_email_idx" ON "workspace_invites" USING btree ("workspace_id","email");--> statement-breakpoint
CREATE UNIQUE INDEX "github_events_user_sha_idx" ON "github_events" USING btree ("user_id","sha") WHERE sha IS NOT NULL;