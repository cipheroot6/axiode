export type GitHubConnection = {
  id: string;
  userId: string;
  githubUserId: string;
  username: string;
  lastSyncedAt: Date | null;
};

export type GitHubEvent = {
  id: string;
  userId: string;
  workspaceId: string;
  repo: string;
  eventType: "push" | "pull_request" | "review";
  language: string | null;
  sha: string;
  occurredAt: Date;
};
