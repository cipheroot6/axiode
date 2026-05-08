export type User = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  createdAt: Date;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  plan: "free" | "team" | "pro";
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
  createdAt: Date;
};

export type WorkspaceMember = {
  id: string;
  workspaceId: string;
  userId: string;
  role: "owner" | "member" | "viewer";
  createdAt: Date;
};

export type CodingSession = {
  id: string;
  userId: string;
  workspaceId: string;
  project: string;
  language: string;
  durationSeconds: number;
  source: "manual" | "github";
  notes: string | null;
  startedAt: Date;
  endedAt: Date | null;
};
