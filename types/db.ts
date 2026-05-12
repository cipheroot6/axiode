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
  plan: "free" | "freelancer" | "agency";
  lsCustomerId: string | null;
  lsSubscriptionId: string | null;
  lsSubscriptionItemId: string | null;
  subscriptionStatus: string | null;
  createdAt: Date;
  updatedAt: Date;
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
  project: string | null;
  language: string | null;
  durationSeconds: number;
  source: "manual" | "github" | "ide";
  notes: string | null;
  startedAt: Date;
  endedAt: Date;
};
