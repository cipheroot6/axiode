"use client"

import { useState, useEffect, useRef } from "react"
import { useParams, useSearchParams, useRouter } from "next/navigation"
import { useSession, signIn } from "next-auth/react"
import { Users, Loader2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { joinWorkspace, getWorkspaceBySlug } from "@/actions/join"
import { GithubIcon as Github } from "@/components/shared/github-icon"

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
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const joiningRef = useRef(false)

  const invalidParams = !slug || !token

  useEffect(() => {
    if (!slug || !token) return
    getWorkspaceBySlug(slug, token).then((res) => {
      if (!res.success) {
        setErrorMsg(res.error || "This invite link is invalid or has expired.")
      } else if (res.data) {
        setWorkspace(res.data)
      } else {
        setErrorMsg("This invite link is invalid or has expired.")
      }
    })
  }, [slug, token])

  useEffect(() => {
    if (status === "authenticated" && workspace && !joiningRef.current && !done) {
      joiningRef.current = true
      joinWorkspace(workspace.slug, token).then((res) => {
        if (res.success && res.data?.redirectTo) {
          setDone(true)
          router.push(res.data.redirectTo)
        } else if (!res.success) {
          if (res.code === "UNAUTHORIZED") {
            signIn("github", { callbackUrl: window.location.href })
          } else {
            setErrorMsg(res.error || "Failed to join the workspace.")
          }
        }
      })
    }
  }, [status, workspace, done, token, router])

  if (invalidParams || errorMsg) {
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
            <CardDescription className="text-base text-zinc-300">
              {errorMsg || "This invite link is invalid or has expired. Contact the workspace owner for a new one."}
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
              You&apos;ve been invited to join <strong>{workspace.name}</strong> on Axiode. Sign in or create an account to get started.
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex flex-col gap-3">
            <Button
              onClick={() => signIn("github", { callbackUrl: window.location.href })}
              className="w-full h-12 text-base font-bold shadow-[0_0_20px_rgba(var(--primary),0.3)] hover:shadow-[0_0_30px_rgba(var(--primary),0.5)] transition-all duration-500 bg-primary text-primary-foreground group flex items-center justify-center gap-2"
            >
              <Github className="h-5 w-5 text-primary-foreground transition-transform group-hover:scale-110" />
              Sign in with GitHub (Recommended)
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push(`/signup?callbackUrl=${encodeURIComponent(window.location.href)}`)}
              className="w-full h-12 text-base font-semibold border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:text-white transition-all duration-300"
            >
              Show other options
            </Button>
          </CardFooter>
        </Card>
      </div>
    )
  }

  return null
}
