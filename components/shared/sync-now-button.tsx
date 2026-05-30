"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { RefreshCw } from "lucide-react"
import { triggerGitHubSync } from "@/actions/github"
import { toast } from "sonner"

export function SyncNowButton() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [isSyncing, setIsSyncing] = useState(false)

  const handleSync = async () => {
    if (isSyncing || isPending) return
    
    setIsSyncing(true)
    const toastId = toast.loading("Syncing repository changes from GitHub...")
    
    startTransition(async () => {
      try {
        const result = await triggerGitHubSync()
        
        if (result.success) {
          toast.success("GitHub repository changes synced successfully!", {
            id: toastId,
          })
          router.refresh()
        } else {
          toast.error(result.error || "Failed to sync GitHub repositories.", {
            id: toastId,
          })
        }
      } catch (err) {
        console.error("Sync error:", err)
        toast.error("An unexpected error occurred during sync. Please try again.", {
          id: toastId,
        })
      } finally {
        setIsSyncing(false)
      }
    })
  }

  const active = isSyncing || isPending

  return (
    <Button
      type="button"
      onClick={handleSync}
      disabled={active}
      className="relative overflow-hidden bg-white text-black hover:bg-white/90 font-semibold transition-all duration-300 flex items-center gap-2 text-xs sm:text-sm py-1.5 sm:py-2 px-3 sm:px-4 active:scale-95 disabled:opacity-50 disabled:pointer-events-none shadow-[0_0_12px_rgba(255,255,255,0.15)] hover:shadow-[0_0_20px_rgba(255,255,255,0.3)]"
    >
      <RefreshCw className={`size-3.5 transition-transform duration-1000 ${active ? "animate-spin" : "group-hover:rotate-180"}`} />
      <span>{active ? "Syncing..." : "Sync Now"}</span>
    </Button>
  )
}
