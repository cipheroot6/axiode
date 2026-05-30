import NextAuth from "next-auth"
import type { Session } from "next-auth"
import type { JWT } from "next-auth/jwt"
import GitHub from "next-auth/providers/github"
import Google from "next-auth/providers/google"
import Credentials from "next-auth/providers/credentials"
import BrevoProvider from "./brevo-provider"
import { EncryptedDrizzleAdapter } from "./encrypted-adapter"
import { db } from "@/lib/db"
import { users, accounts, sessions, verificationTokens, githubConnections, workspaceMembers } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import bcrypt from "bcryptjs"
import { encrypt } from "./token-encryption"
import { redis } from "@/lib/upstash/redis"
import * as Sentry from "@sentry/nextjs"

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: EncryptedDrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: "jwt" },
  secret: process.env.AUTH_SECRET,
  providers: [
    BrevoProvider(),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID || process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET || process.env.AUTH_GITHUB_SECRET,
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
           scope: "read:user user:email repo",
        },
      },
    }),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined
        const password = credentials?.password as string | undefined

        if (!email || !password) return null

        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.email, email))
          .limit(1)

        if (!user || !user.password) return null

        const isValid = await bcrypt.compare(password, user.password)
        if (!isValid) return null

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, req }: {
      token: JWT & { id?: string; activeWorkspaceId?: string; role?: string | null }
      user?: { id?: string }
      req?: {
        headers?: { get: (name: string) => string | null }
        cookies?: { get: (name: string) => { value: string } | undefined }
      }
    }) {
      if (user) {
        token.id = user.id
      }
      
      const userId = (token.id as string) || (token.sub as string)
      if (!userId) return token

      // Resolve the browser's dynamic active_workspace_id
      let currentActiveWorkspaceId: string | null = null
      if (req && typeof req.headers?.get === 'function') {
        const cookieHeader = req.headers.get("cookie");
        if (cookieHeader) {
          const match = cookieHeader.match(/active_workspace_id=([^;]+)/);
          if (match) currentActiveWorkspaceId = match[1];
        }
      } else if (req && req.cookies && typeof req.cookies.get === 'function') {
        currentActiveWorkspaceId = req.cookies.get("active_workspace_id")?.value ?? null;
      }

      // Check if we already have the profile and correct role cached in the JWE cookie!
      // If the cached activeWorkspaceId in the JWT matches the browser cookie, we return the JWT immediately with ZERO Redis/DB hits!
      const isWorkspaceMatch = token.activeWorkspaceId === currentActiveWorkspaceId
      if (token.name && token.picture && isWorkspaceMatch && token.role !== undefined) {
        return token
      }

      // If we don't have the profile cached in JWT, fetch and cache it in the JWT
      if (!token.name || !token.picture) {
        const [dbUser] = await db
          .select({ name: users.name, image: users.image })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1)
        if (dbUser) {
          token.name = dbUser.name
          token.picture = dbUser.image
        }
      }

      // If there's a workspace mismatch or role is not set, resolve the new role
      if (!isWorkspaceMatch || token.role === undefined) {
        const activeWorkspaceId = currentActiveWorkspaceId
        
        const cacheKey = activeWorkspaceId
          ? `axiode:user:${userId}:workspace:${activeWorkspaceId}:role`
          : `axiode:user:${userId}:active-role`

        let role: string | null = null
        try {
          role = await redis.get<string>(cacheKey)
        } catch (err) {
          console.error("Failed to read role from Redis in JWT callback:", err)
        }

        if (role === null) {
          let membership;
          if (activeWorkspaceId) {
            membership = await db.query.workspaceMembers.findFirst({
              where: and(
                eq(workspaceMembers.userId, userId),
                eq(workspaceMembers.workspaceId, activeWorkspaceId)
              ),
            })
          }
          if (!membership) {
            membership = await db.query.workspaceMembers.findFirst({
              where: eq(workspaceMembers.userId, userId),
            })
          }
          role = membership?.role ?? null
          // Cache the negative/positive authorization in Redis using the __none__ sentinel
          try {
            await redis.set(cacheKey, role ?? "__none__", { ex: 3600 })
          } catch (err) {
            console.error("Failed to write role to Redis:", err)
          }
        }

        // Standardize Sentinel Role caching
        if (role === "__none__") {
          role = null
        }

        token.role = role
        token.activeWorkspaceId = activeWorkspaceId || undefined
      }

      return token
    },
    async session({ session, token }: { session: Session; token: JWT & { activeWorkspaceId?: string; role?: string | null } }) {
      const userId = (token?.id as string) || (token?.sub as string)
      if (userId) {
        session.user.id = userId
        session.user.name = token.name as string | null
        session.user.image = token.picture as string | null
        session.user.role = token.role as string | null
      }
      return session
    },
    async signIn({ user, account, profile }) {
      // ── OAuth Account Takeover Prevention ──────────────────────────────
      // Block OAuth sign-in from linking to an existing account with an
      // unverified email. This prevents the attack where:
      //   1. Attacker creates credentials account with victim@example.com
      //   2. Victim signs in with OAuth (GitHub/Google) using that email
      //   3. allowDangerousEmailAccountLinking would merge into attacker's account
      //
      // We only block when the existing account is unverified (credential-only).
      // OAuth-created accounts always have emailVerified set by the adapter.
      if (
        account?.provider !== "credentials" &&
        user.email
      ) {
        const [existingUser] = await db
          .select({ id: users.id, emailVerified: users.emailVerified, password: users.password })
          .from(users)
          .where(eq(users.email, user.email))
          .limit(1)

        // If the existing account has an unverified email AND was created via
        // credentials (has a password hash), block the OAuth link attempt.
        // This means the attacker squatted the email — don't let OAuth merge into it.
        if (existingUser && !existingUser.emailVerified && existingUser.password) {
          return false // Blocks sign-in — NextAuth redirects to error page
        }
      }

      if (account?.provider === "github" && account.access_token && user.id) {
        try {
          const githubUsername = (profile as { login?: string })?.login || user.name || ""
          const encryptedToken = await encrypt(account.access_token)
          await db
            .insert(githubConnections)
            .values({
              userId: user.id,
              githubUserId: account.providerAccountId,
              username: githubUsername,
              accessToken: encryptedToken,
            })
            .onConflictDoUpdate({
              target: githubConnections.userId,
              set: {
                username: githubUsername,
                accessToken: encryptedToken,
                disconnected: false,
              },
            })
        } catch (e: unknown) {
          const errMsg = (e as Error).message || ""
          if (errMsg.includes("foreign key constraint") || errMsg.includes("violates foreign key")) {
            console.error("Failed to insert github connection during signIn (expected for new users):", errMsg)
          } else {
            console.error("Unexpected error inserting github connection:", e)
            Sentry.captureException(e)
          }
        }
      }

      // Cache the OAuth profile picture in the oauthImage database column
      if (user.id && user.image && (account?.provider === "github" || account?.provider === "google")) {
        try {
          await db
            .update(users)
            .set({ oauthImage: user.image })
            .where(eq(users.id, user.id))
        } catch (e: unknown) {
          console.error("Failed to update user profile picture during signIn:", (e as Error).message)
          Sentry.captureException(e)
        }
      }

      return true
    },
  },
  events: {
    async linkAccount({ user, account, profile }) {
      // For brand new users, the signIn callback fails to insert into githubConnections
      // because the user row doesn't exist yet. The linkAccount event fires AFTER the user
      // is created in the database, making it the perfect place to establish the initial connection.
      if (account?.provider === "github" && account.access_token && user.id) {
        const githubUsername = (profile as { login?: string })?.login || user.name || ""
        const encryptedToken = await encrypt(account.access_token)
        await db
          .insert(githubConnections)
          .values({
            userId: user.id,
            githubUserId: account.providerAccountId,
            username: githubUsername,
            accessToken: encryptedToken,
          })
          .onConflictDoUpdate({
            target: githubConnections.userId,
            set: {
              username: githubUsername,
              accessToken: encryptedToken,
              disconnected: false,
            },
          })
      }

      // Also set the initial profile picture for new signups
      if (user.id && user.image && (account?.provider === "github" || account?.provider === "google")) {
        await db
          .update(users)
          .set({ oauthImage: user.image })
          .where(eq(users.id, user.id))
      }
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
})
