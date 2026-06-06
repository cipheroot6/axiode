import type { NextAuthConfig } from "next-auth"
import Google from "next-auth/providers/google"
import GitHub from "next-auth/providers/github"
import BrevoProvider from "./brevo-provider"

export const authConfig = {
  providers: [
    BrevoProvider(),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID || process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET || process.env.AUTH_GITHUB_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    // Lightweight Edge-compatible callbacks for middleware
    // We only pass through the token to avoid database calls
    async jwt({ token }) {
      return token
    },
    async session({ session, token }: any) {
      if (token) {
        session.user.id = (token.id as string) || (token.sub as string)
        session.user.role = token.role as string | null
      }
      return session
    },
  },
} satisfies NextAuthConfig
