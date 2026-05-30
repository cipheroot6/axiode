"use client"

import { useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Unplug, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { disconnectGitHubAccount } from "@/actions/github"

export function DisconnectGitHubButton() {
  const [isPending, startTransition] = useTransition()

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          const result = await disconnectGitHubAccount()
          if (!result.success) {
            toast.error(result.error)
          } else {
            toast.success("GitHub account disconnected", {
              description: "You can now cleanly reconnect your account.",
            })
          }
        })
      }}
      className="border-red-500/20 bg-red-500/5 text-red-500 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30 transition-all font-semibold flex items-center gap-2 px-3 py-1.5 h-8 text-xs"
    >
      {isPending ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Unplug className="size-3.5" />
      )}
      Disconnect
    </Button>
  )
}
