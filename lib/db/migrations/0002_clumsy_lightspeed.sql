ALTER TABLE "workspaces" ADD COLUMN "invite_token" text NOT NULL;--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_invite_token_unique" UNIQUE("invite_token");