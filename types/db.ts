export type User = {
  id: string;
  name: string | null;
  email: string;
  emailVerified: Date | null;
  password: string | null;
  image: string | null;
  createdAt: Date;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  plan: "basic" | "growth" | "scale" | "enterprise" | null;
  lsCustomerId: string | null;
  lsSubscriptionId: string | null;
  lsSubscriptionItemId: string | null;
  subscriptionStatus: "active" | "trialing" | "past_due" | "canceled" | null;
  trialEndsAt: Date | null;
  ssoProvider: string | null;
  ssoConfig: string | null;
  inviteToken: string;
  createdAt: Date;
  updatedAt: Date;
};

export type WorkspaceMember = {
  id: string;
  workspaceId: string;
  userId: string;
  role: "primary_owner" | "co_owner" | "developer";
  createdAt: Date;
};

export type WorkspaceInvite = {
  id: string;
  workspaceId: string;
  email: string;
  token: string;
  role: "co_owner" | "developer";
  expiresAt: Date;
  createdAt: Date;
};

export type CodingSession = {
  id: string;
  userId: string;
  workspaceId: string;
  project: string | null;
  language: string | null;
  durationSeconds: number;
  source: "manual" | "github" | "ide";
  notes: string | null;
  startedAt: Date;
  endedAt: Date;
};

export type ApiKey = {
  id: string;
  userId: string;
  name: string;
  keyHash: string;
  lastUsedAt: Date | null;
  createdAt: Date;
};

export type GitHubConnection = {
  id: string;
  userId: string;
  githubUserId: string;
  username: string;
  accessToken: string;
  disconnected: boolean;
  lastSyncedAt: Date | null;
  createdAt: Date;
};

export type GitHubEvent = {
  id: string;
  userId: string;
  workspaceId: string;
  repo: string;
  eventType: "push" | "pull_request" | "review";
  language: string | null;
  sha: string | null;
  message: string | null;
  occurredAt: Date;
  createdAt: Date;
};
