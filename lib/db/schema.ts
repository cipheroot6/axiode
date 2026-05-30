import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  timestamp,
  boolean,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core"
import { relations, sql } from "drizzle-orm"

// ── Enums ───────────────────────────────────────────────────────────────────
export const planEnum = pgEnum("plan", ["basic", "growth", "scale", "enterprise"])
export const roleEnum = pgEnum("role", ["primary_owner", "co_owner", "developer"])
export const sourceEnum = pgEnum("source", ["manual", "github", "ide"])
export const eventTypeEnum = pgEnum("event_type", [
  "push",
  "pull_request",
  "review",
])
export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "trialing",
  "past_due",
  "canceled",
])

// ── NextAuth tables ─────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("email_verified"),
  password: text("password"), // null for OAuth-only users
  image: text("image"),
  oauthImage: text("oauth_image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refreshToken: text("refresh_token"),
    accessToken: text("access_token"),
    expiresAt: integer("expires_at"),
    tokenType: text("token_type"),
    scope: text("scope"),
    idToken: text("id_token"),
    sessionState: text("session_state"),
  },
  (account) => [
    primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
  ]
)

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires").notNull(),
})

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    purpose: text("purpose").default("email-verify").notNull(),
    expires: timestamp("expires").notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token, vt.purpose] })]
)

// ── Workspaces ──────────────────────────────────────────────────────────────
export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  plan: planEnum("plan"), // null during trial
  lsCustomerId: text("ls_customer_id"),
  lsSubscriptionId: text("ls_subscription_id"),
  lsSubscriptionItemId: text("ls_subscription_item_id"),
  subscriptionStatus: subscriptionStatusEnum("subscription_status"),
  trialEndsAt: timestamp("trial_ends_at"), // now+7d on signup
  ssoProvider: text("sso_provider"),
  ssoConfig: text("sso_config"),
  inviteToken: text("invite_token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: roleEnum("role").default("developer").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("workspace_members_workspace_user_idx").on(
      table.workspaceId,
      table.userId
    ),
  ]
)

export const workspaceInvites = pgTable(
  "workspace_invites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    token: text("token").notNull().unique(),
    role: roleEnum("role").default("developer").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("workspace_invites_workspace_email_idx").on(
      table.workspaceId,
      table.email
    ),
  ]
)

// ── Coding sessions ─────────────────────────────────────────────────────────
export const codingSessions = pgTable("coding_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  project: text("project"),
  language: text("language"),
  durationSeconds: integer("duration_seconds").notNull(),
  source: sourceEnum("source").default("manual").notNull(),
  notes: text("notes"),
  startedAt: timestamp("started_at").notNull(),
  endedAt: timestamp("ended_at").notNull(),
  // valid values: "coding" | "debugging" | "building" | "ai coding" | "code reviewing"
  category: text("category"),
  aiLineChanges: integer("ai_line_changes"),
  humanLineChanges: integer("human_line_changes"),
  agent: text("agent"),
  // valid values: "file" | "app" | "domain"
  entityType: text("entity_type"),
  plugin: text("plugin"),
  lineNo: integer("line_no"),
  cursorPos: integer("cursor_pos"),
  linesInFile: integer("lines_in_file"),
  isWrite: boolean("is_write").default(false).notNull(),
},
(table) => [
  index("coding_sessions_user_started_idx").on(table.userId, table.startedAt),
  index("coding_sessions_workspace_started_idx").on(table.workspaceId, table.startedAt),
  index("coding_sessions_user_source_ended_idx").on(table.userId, table.source, table.endedAt),
  index("coding_sessions_workspace_ended_idx").on(table.workspaceId, table.endedAt),
])

// ── API Keys (VS Code extension auth) ───────────────────────────────────────
// The key itself is stored as a SHA-256 hash. The raw key is only shown once on creation.
export const apiKeys = pgTable("api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // e.g. "VS Code — MacBook"
  keyHash: text("key_hash").notNull().unique(), // SHA-256 hash of the raw key
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

// ── GitHub ───────────────────────────────────────────────────────────────────
export const githubConnections = pgTable("github_connections", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" })
    .unique(),
  githubUserId: text("github_user_id").notNull(),
  username: text("username").notNull(),
  accessToken: text("access_token").notNull(),
  disconnected: boolean("disconnected").default(false).notNull(),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const githubEvents = pgTable(
  "github_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    repo: text("repo").notNull(),
    eventType: eventTypeEnum("event_type").notNull(),
    language: text("language"),
    sha: text("sha"),
    message: text("message"),
    occurredAt: timestamp("occurred_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    // Prevents duplicate events on re-sync — onConflictDoNothing requires this
    uniqueIndex("github_events_user_sha_idx")
      .on(table.userId, table.sha)
      .where(sql`sha IS NOT NULL`),
  ]
)

// ── Relations ────────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ many, one }) => ({
  accounts: many(accounts),
  sessions: many(sessions),
  workspaceMembers: many(workspaceMembers),
  codingSessions: many(codingSessions),
  githubConnection: one(githubConnections),
  githubEvents: many(githubEvents),
  apiKeys: many(apiKeys),
}))

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
}))

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}))

export const workspacesRelations = relations(workspaces, ({ many }) => ({
  members: many(workspaceMembers),
  invites: many(workspaceInvites),
  codingSessions: many(codingSessions),
}))

export const workspaceMembersRelations = relations(
  workspaceMembers,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [workspaceMembers.workspaceId],
      references: [workspaces.id],
    }),
    user: one(users, {
      fields: [workspaceMembers.userId],
      references: [users.id],
    }),
  })
)

export const workspaceInvitesRelations = relations(
  workspaceInvites,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [workspaceInvites.workspaceId],
      references: [workspaces.id],
    }),
  })
)

export const codingSessionsRelations = relations(
  codingSessions,
  ({ one }) => ({
    user: one(users, {
      fields: [codingSessions.userId],
      references: [users.id],
    }),
    workspace: one(workspaces, {
      fields: [codingSessions.workspaceId],
      references: [workspaces.id],
    }),
  })
)

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  user: one(users, { fields: [apiKeys.userId], references: [users.id] }),
}))

export const githubConnectionsRelations = relations(
  githubConnections,
  ({ one }) => ({
    user: one(users, {
      fields: [githubConnections.userId],
      references: [users.id],
    }),
  })
)

export const githubEventsRelations = relations(githubEvents, ({ one }) => ({
  user: one(users, {
    fields: [githubEvents.userId],
    references: [users.id],
  }),
}))
