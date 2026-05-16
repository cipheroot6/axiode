"use client"

import { useState, useEffect } from "react"
import { useParams, useSearchParams, useRouter } from "next/navigation"
import { useSession, signIn } from "next-auth/react"
import { Users, Loader2, CheckCircle, AlertCircle, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { joinWorkspace, getWorkspaceBySlug } from "@/actions/join"

type WorkspaceInfo = {
  id: string
  name: string
  slug: string
}

export default function JoinPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const { data: session, status } = useSession()
  const slug = params.slug as string
  const token = searchParams.get("t") || ""

  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null)
  const [invalid, setInvalid] = useState(false)
  const [joining, setJoining] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!slug || !token) {
      setInvalid(true)
      return
    }
    getWorkspaceBySlug(slug, token).then((w) => {
      if (w) setWorkspace(w)
      else setInvalid(true)
    })
  }, [slug, token])

  useEffect(() => {
    if (status === "authenticated" && workspace && !joining && !done) {
      setJoining(true)
      joinWorkspace(workspace.slug, token).then((res) => {
        if (res.redirect) {
          setDone(true)
          router.push(res.redirect)
        } else if (res.needsAuth) {
          signIn(undefined, { callbackUrl: window.location.href })
        } else {
          setInvalid(true)
        }
      })
    }
  }, [status, workspace, joining, done, token, router])

  if (invalid) {
    return (
      <div className="flex items-center justify-center min-h-[80vh] px-4">
        <Card className="w-full max-w-md border-white/[0.08] bg-white/[0.02] backdrop-blur-2xl text-center">
          <CardHeader>
            <div className="flex justify-center mb-4">
              <div className="rounded-2xl bg-red-500/10 p-4 ring-1 ring-red-500/20">
                <AlertCircle className="h-8 w-8 text-red-400" />
              </div>
            </div>
            <CardTitle className="text-2xl">Invalid Invite Link</CardTitle>
            <CardDescription className="text-base">
              This invite link is invalid or has expired. Contact the workspace owner for a new one.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (!workspace || status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (status === "unauthenticated") {
    return (
      <div className="flex items-center justify-center min-h-[80vh] px-4">
        <Card className="w-full max-w-md border-white/[0.08] bg-white/[0.02] backdrop-blur-2xl text-center">
          <CardHeader>
            <div className="flex justify-center mb-4">
              <div className="rounded-2xl bg-primary/10 p-4 ring-1 ring-primary/20">
                <Users className="h-8 w-8 text-primary" />
              </div>
            </div>
            <CardTitle className="text-2xl">Join {workspace.name}</CardTitle>
            <CardDescription className="text-base">
              You&apos;ve been invited to join <strong>{workspace.name}</strong> on DevPulse. Sign in or create an account to get started.
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex flex-col gap-3">
            <Button
              onClick={() => signIn(undefined, { callbackUrl: window.location.href })}
              className="w-full h-12 text-base font-bold"
            >
              Sign in to Join
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <p className="text-xs text-muted-foreground">
              Don&apos;t have an account?{" "}
              <button onClick={() => router.push(`/signup`)} className="text-primary hover:underline font-medium">
                Sign up
              </button>
            </p>
          </CardFooter>
        </Card>
      </div>
    )
  }

  return null
}
