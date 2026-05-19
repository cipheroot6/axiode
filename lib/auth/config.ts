import NextAuth from "next-auth"
import GitHub from "next-auth/providers/github"
import Google from "next-auth/providers/google"
import Credentials from "next-auth/providers/credentials"
import BrevoProvider from "./brevo-provider"
import { EncryptedDrizzleAdapter } from "./encrypted-adapter"
import { db } from "@/lib/db"
import { users, accounts, sessions, verificationTokens, githubConnections, workspaceMembers } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import bcrypt from "bcryptjs"

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: EncryptedDrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: "jwt" },
  secret: process.env.AUTH_SECRET,
  trustHost: process.env.NODE_ENV === "development",
  cookies: {
    sessionToken: {
      name: `authjs.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
    callbackUrl: {
      name: `authjs.callback-url`,
      options: {
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
    csrfToken: {
      name: `authjs.csrf-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  providers: [
    BrevoProvider(),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
           scope: "read:user user:email repo",
        },
      },
    }),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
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
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
      }
      
      const userId = (token.id as string) || (token.sub as string)
      
      // Fetch role on sign-in; persists in JWT for subsequent requests
      if (userId && token.role === undefined) {
        const membership = await db.query.workspaceMembers.findFirst({
          where: eq(workspaceMembers.userId, userId),
        })
        token.role = membership?.role ?? null
      }
      return token
    },
    async session({ session, token }) {
      const userId = (token?.id as string) || (token?.sub as string)
      if (userId) {
        session.user.id = userId
      }
      if (token?.role !== undefined) {
        session.user.role = token.role as string | null
      }
      return session
    },
    async signIn({ user, account }) {
      if (account?.provider === "github" && account.access_token && user.id) {
        await db
          .insert(githubConnections)
          .values({
            userId: user.id,
            githubUserId: account.providerAccountId,
            username: user.name ?? "",
            accessToken: account.access_token,
          })
          .onConflictDoUpdate({
            target: githubConnections.userId,
            set: {
              accessToken: account.access_token,
              disconnected: false,
            },
          })
      }
      return true
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
})
