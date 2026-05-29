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
import { cookies } from "next/headers"

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: EncryptedDrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: "jwt" },
  secret: process.env.AUTH_SECRET,
  trustHost: true,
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
      token: JWT & { id?: string }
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
      
      if (userId) {
        // Fetch fresh name and image — cached in Redis (5 min TTL)
        const profileCacheKey = `axiode:user:${userId}:profile`
        let profile: { name: string | null; image: string | null } | null = null
        try {
          profile = await redis.get<{ name: string | null; image: string | null }>(profileCacheKey)
        } catch (err) {
          console.error("Failed to read profile from Redis:", err)
        }

        if (!profile) {
          const [dbUser] = await db
            .select({ name: users.name, image: users.image })
            .from(users)
            .where(eq(users.id, userId))
            .limit(1)
          if (dbUser) {
            profile = dbUser
            try {
              await redis.set(profileCacheKey, profile, { ex: 300 })
            } catch (err) {
              console.error("Failed to write profile to Redis:", err)
            }
          }
        }

        if (profile) {
          token.name = profile.name
          token.picture = profile.image
        }

        let activeWorkspaceId: string | null | undefined = null
        if (req && typeof req.headers?.get === 'function') {
          const cookieHeader = req.headers.get("cookie");
          if (cookieHeader) {
            const match = cookieHeader.match(/active_workspace_id=([^;]+)/);
            if (match) activeWorkspaceId = match[1];
          }
        } else if (req && req.cookies && typeof req.cookies.get === 'function') {
          activeWorkspaceId = req.cookies.get("active_workspace_id")?.value;
        }
        
        const cacheKey = activeWorkspaceId
          ? `axiode:user:${userId}:workspace:${activeWorkspaceId}:role`
          : `axiode:user:${userId}:active-role`
        
        let role: string | null = null
        try {
          role = await redis.get<string>(cacheKey)
        } catch (err) {
          console.error("Failed to read role from Redis:", err)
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
          try {
            await redis.set(cacheKey, role, { ex: 3600 })
          } catch (err) {
            console.error("Failed to write role to Redis:", err)
          }
        }
        token.role = role
      }
      return token
    },
    async session({ session, token }: { session: Session; token: JWT }) {
      const userId = (token?.id as string) || (token?.sub as string)
      if (userId) {
        session.user.id = userId
        session.user.name = token.name as string | null
        session.user.image = token.picture as string | null

        // Fetch fresh role dynamically from Redis/DB instead of trusting JWE token.role
        let activeWorkspaceId: string | null = null
        try {
          const cookieStore = await cookies()
          activeWorkspaceId = cookieStore.get("active_workspace_id")?.value ?? null
        } catch {
          // cookies() can fail in static generation or non-request contexts
        }

        const cacheKey = activeWorkspaceId
          ? `axiode:user:${userId}:workspace:${activeWorkspaceId}:role`
          : `axiode:user:${userId}:active-role`

        let role: string | null = null
        try {
          role = await redis.get<string>(cacheKey)
        } catch (err) {
          console.error("Failed to read role from Redis in session callback:", err)
        }

        if (role === null) {
          let membership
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
          try {
            await redis.set(cacheKey, role, { ex: 3600 })
          } catch (err) {
            console.error("Failed to write role to Redis in session callback:", err)
          }
        }
        session.user.role = role
      }
      return session
    },
    async signIn({ user, account }) {
      if (account?.provider === "github" && account.access_token && user.id) {
        try {
          const encryptedToken = await encrypt(account.access_token)
          await db
            .insert(githubConnections)
            .values({
              userId: user.id,
              githubUserId: account.providerAccountId,
              username: user.name ?? "",
              accessToken: encryptedToken,
            })
            .onConflictDoUpdate({
              target: githubConnections.userId,
              set: {
                accessToken: encryptedToken,
                disconnected: false,
              },
            })
        } catch (e: unknown) {
          // This will throw a foreign key error for brand new users because NextAuth fires signIn
          // before inserting the user into the database. We can safely swallow this error.
          console.error("Failed to insert github connection during signIn (expected for new users):", (e as Error).message)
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
        }
      }

      return true
    },
  },
  events: {
    async linkAccount({ user, account }) {
      // For brand new users, the signIn callback fails to insert into githubConnections
      // because the user row doesn't exist yet. The linkAccount event fires AFTER the user
      // is created in the database, making it the perfect place to establish the initial connection.
      if (account?.provider === "github" && account.access_token && user.id) {
        const encryptedToken = await encrypt(account.access_token)
        await db
          .insert(githubConnections)
          .values({
            userId: user.id,
            githubUserId: account.providerAccountId,
            username: user.name ?? "",
            accessToken: encryptedToken,
          })
          .onConflictDoUpdate({
            target: githubConnections.userId,
            set: {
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
