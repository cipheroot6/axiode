"use client"

import { useState, useEffect, useRef } from "react"
import { useParams, useSearchParams, useRouter } from "next/navigation"
import { useSession, signIn } from "next-auth/react"
import { Users, Loader2, AlertCircle, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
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
  const { status } = useSession()
  const slug = params.slug as string
  const token = searchParams.get("t") || ""

  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null)
  const [fetchError, setFetchError] = useState(false)
  const [done, setDone] = useState(false)
  const joiningRef = useRef(false)

  const invalidParams = !slug || !token

  useEffect(() => {
    if (!slug || !token) return
    getWorkspaceBySlug(slug, token).then((res) => {
      if (res.success && res.data) setWorkspace(res.data)
      else setFetchError(true)
    })
  }, [slug, token])

  useEffect(() => {
    if (status === "authenticated" && workspace && !joiningRef.current && !done) {
      joiningRef.current = true
      joinWorkspace(workspace.slug, token).then((res) => {
        if (res.success && res.data?.redirectTo) {
          setDone(true)
          router.push(res.data.redirectTo)
        } else if (!res.success && res.code === "UNAUTHORIZED") {
          signIn(undefined, { callbackUrl: window.location.href })
        } else {
          setFetchError(true)
        }
      })
    }
  }, [status, workspace, done, token, router])

  if (invalidParams || fetchError) {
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
              <button onClick={() => router.push(`/signup?callbackUrl=${encodeURIComponent(window.location.href)}`)} className="text-primary hover:underline font-medium">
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
