"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { Copy, Check } from "lucide-react"

export function InviteCopyButton({ inviteUrl }: { inviteUrl: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      toast.success("Invite link copied to clipboard!")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Failed to copy link.")
    }
  }

  return (
    <div className="flex gap-2 w-full max-w-2xl">
      <Input
        value={inviteUrl}
        readOnly
        className="font-mono text-xs md:text-sm bg-white/[0.02] border-white/10 text-muted-foreground select-all h-10 flex-1 truncate"
      />
      <Button
        type="button"
        variant="outline"
        onClick={handleCopy}
        className="h-10 px-4 border-white/10 hover:bg-white/[0.05] transition-colors flex items-center gap-1.5 font-medium shrink-0"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 text-emerald-500" />
            <span className="text-emerald-500">Copied!</span>
          </>
        ) : (
          <>
            <Copy className="h-4 w-4 text-muted-foreground" />
            <span>Copy</span>
          </>
        )}
      </Button>
    </div>
  )
}
