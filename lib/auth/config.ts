import NextAuth from "next-auth"
import type { Session } from "next-auth"
import type { JWT } from "next-auth/jwt"

import { authConfig } from "./auth.config"
import Credentials from "next-auth/providers/credentials"
import BrevoProvider from "./brevo-provider"
import { EncryptedDrizzleAdapter } from "./encrypted-adapter"
import { db } from "@/lib/db"
import { users, accounts, sessions, verificationTokens, workspaceMembers } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { comparePassword } from "@/lib/auth/password"
import { encrypt } from "./token-encryption"
import { redis } from "@/lib/upstash/redis"
import * as Sentry from "@sentry/nextjs"

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: EncryptedDrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: "jwt" },
  secret: process.env.AUTH_SECRET,
  providers: [
    ...authConfig.providers,
    BrevoProvider(),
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

        const isValid = await comparePassword(password, user.password)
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
      async jwt({ token, user, trigger, session }: {
        token: JWT & { id?: string; activeWorkspaceId?: string; role?: string | null }
        user?: { id?: string }
        trigger?: "signIn" | "signUp" | "update"
        session?: { activeWorkspaceId?: string } & Record<string, unknown>
      }) {
        // Only runs once on sign-in — DB query happens here
        if (user?.id) {
          token.id = user.id
          const membership = await db.query.workspaceMembers.findFirst({
            where: eq(workspaceMembers.userId, user.id)
          })
           token.role = membership?.role ?? null
           token.activeWorkspaceId = membership?.workspaceId ?? undefined
        }

      // Refresh role when workspace is switched
      if (trigger === 'update' && typeof session?.activeWorkspaceId === 'string') {
        const membership = await db.query.workspaceMembers.findFirst({
          where: and(
            eq(workspaceMembers.userId, token.id as string),
            eq(workspaceMembers.workspaceId, session.activeWorkspaceId)
          )
        })
        token.role = membership?.role ?? null
        token.activeWorkspaceId = session.activeWorkspaceId
      }

      return token // No Redis. No DB. Just the token.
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

      // Cache the OAuth profile picture in the oauthImage database column
      if (user.id && user.image && (account?.provider === "google" || account?.provider === "github")) {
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
    async linkAccount({ user, account }) {
      // Set the initial profile picture for new signups
      if (user.id && user.image && (account?.provider === "google" || account?.provider === "github")) {
        await db
          .update(users)
          .set({ oauthImage: user.image })
          .where(eq(users.id, user.id))
      }
    },
  },
})
