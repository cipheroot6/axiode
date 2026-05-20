import { db } from "@/lib/db"
import { users, verificationTokens } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { CheckCircle2, XCircle } from "lucide-react"

export const metadata = {
  title: "Verify Email - DevPulse",
  description: "Confirm your DevPulse account email verification.",
}

interface PageProps {
  searchParams: Promise<{
    token?: string
    email?: string
  }>
}

export default async function VerifyEmailPage({ searchParams }: PageProps) {
  const params = await searchParams
  const token = params.token
  const email = params.email

  if (!token || !email) {
    return <ErrorState message="Missing verification details." />
  }

  // Look up token
  const vt = await db.query.verificationTokens.findFirst({
    where: and(
      eq(verificationTokens.identifier, email),
      eq(verificationTokens.token, token)
    ),
  })

  if (!vt || new Date() > new Date(vt.expires)) {
    return <ErrorState message="The verification link has expired or is invalid." />
  }

  // Update user verified state
  await db
    .update(users)
    .set({ emailVerified: new Date() })
    .where(eq(users.email, email))

  // Clean up token
  await db
    .delete(verificationTokens)
    .where(
      and(
        eq(verificationTokens.identifier, email),
        eq(verificationTokens.token, token)
      )
    )

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 bg-black text-white relative overflow-hidden select-none">
      {/* Background Gradients */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-primary/20 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-sm rounded-2xl border border-white/[0.08] bg-neutral-900/40 backdrop-blur-xl p-8 text-center shadow-2xl relative z-10 animate-in fade-in zoom-in duration-500">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10">
          <CheckCircle2 className="h-8 w-8 text-emerald-500 animate-pulse" />
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-white mb-2">
          Email Verified!
        </h1>
        <p className="text-sm text-muted-foreground/80 leading-relaxed mb-8">
          Thank you. Your email address <span className="text-white font-medium">{email}</span> has been confirmed. You now have complete access.
        </p>

        <Button asChild className="w-full h-11 text-sm font-bold shadow-[0_0_20px_rgba(var(--primary),0.3)] bg-primary text-primary-foreground">
          <Link href="/dashboard">Go to Dashboard</Link>
        </Button>
      </div>
    </div>
  )
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 bg-black text-white relative overflow-hidden select-none">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-red-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-sm rounded-2xl border border-red-500/15 bg-neutral-900/40 backdrop-blur-xl p-8 text-center shadow-2xl relative z-10 animate-in fade-in zoom-in duration-500">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10">
          <XCircle className="h-8 w-8 text-red-500 animate-pulse" />
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-white mb-2">
          Verification Failed
        </h1>
        <p className="text-sm text-red-400/80 leading-relaxed mb-8">{message}</p>

        <Button asChild variant="outline" className="w-full h-11 text-sm border-white/10 bg-white/[0.02] hover:bg-white/[0.08]">
          <Link href="/login">Back to Sign In</Link>
        </Button>
      </div>
    </div>
  )
}
