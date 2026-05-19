"use client"

import { signIn } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { GithubIcon as Github } from "@/components/shared/github-icon"

export function ConnectGitHubButton() {
  return (
    <Button
      onClick={() => signIn("github", { callbackUrl: "/github" })}
      className="bg-white text-black hover:bg-white/90 font-semibold transition-colors flex items-center gap-2 text-xs sm:text-sm py-2 px-4"
    >
      <Github className="size-4" />
      Connect GitHub Account
    </Button>
  )
}
