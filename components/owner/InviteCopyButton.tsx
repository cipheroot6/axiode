"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { Copy, Check, RefreshCw, AlertTriangle } from "lucide-react"
import { rotateInviteToken } from "@/actions/workspace"
import { cn } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function InviteCopyButton({
  workspaceId,
  inviteUrl,
}: {
  workspaceId: string
  inviteUrl: string
}) {
  const [copied, setCopied] = useState(false)
  const [rotating, setRotating] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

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

  async function handleRotate() {
    if (rotating) return
    setRotating(true)
    try {
      const result = await rotateInviteToken(workspaceId)
      if (!result.success) {
        toast.error(result.error || "Failed to rotate invite link.")
      } else {
        toast.success("Invite link rotated successfully!")
        setIsOpen(false)
      }
    } catch {
      toast.error("Something went wrong.")
    } finally {
      setRotating(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 w-full max-w-2xl">
      <div className="flex gap-2 w-full">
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
        <Button
          type="button"
          variant="outline"
          disabled={rotating}
          onClick={() => setIsOpen(true)}
          className="h-10 px-4 border-white/10 hover:bg-white/[0.05] hover:text-red-400 hover:border-red-500/30 transition-all flex items-center gap-1.5 font-medium shrink-0"
        >
          <RefreshCw className={cn("h-4 w-4 text-muted-foreground", rotating && "animate-spin")} />
          <span>Rotate</span>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground/50">
        Rotating the invite link invalidates the current link immediately. Anyone trying to join with the old link will receive an error.
      </p>

      <Dialog open={isOpen} onOpenChange={(open) => !rotating && setIsOpen(open)}>
        <DialogContent className="border border-white/[0.08] bg-[#0c0c0e] text-white p-6 max-w-sm">
          <DialogHeader className="flex flex-col items-center text-center">
            <div className="flex items-center justify-center size-12 rounded-full bg-amber-500/10 border border-amber-500/20 mb-3 animate-pulse">
              <AlertTriangle className="size-6 text-amber-500" />
            </div>
            <DialogTitle className="text-xl font-bold tracking-tight text-white">
              Rotate Invite Link?
            </DialogTitle>
            <DialogDescription className="text-muted-foreground/80 mt-2 text-left w-full text-sm leading-relaxed">
              Are you sure you want to rotate the invite link? The current link will{" "}
              <span className="text-white font-semibold underline decoration-amber-500/50">
                immediately become invalid
              </span>
              . Anyone trying to join with the old link will receive an error.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex flex-row justify-center sm:justify-center gap-2 mt-4">
            <Button
              variant="ghost"
              onClick={() => setIsOpen(false)}
              disabled={rotating}
              className="w-full sm:w-auto text-muted-foreground hover:text-white hover:bg-white/[0.04] sm:order-first"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRotate}
              disabled={rotating}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 font-medium"
            >
              {rotating ? (
                <>
                  <RefreshCw className="size-4 animate-spin" />
                  <span>Rotating...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="size-4" />
                  <span>Rotate Link</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
