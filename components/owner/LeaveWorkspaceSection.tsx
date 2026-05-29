"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { leaveWorkspace } from "@/actions/workspace"
import { Loader2, LogOut } from "lucide-react"

interface LeaveWorkspaceSectionProps {
  workspaceId: string
  workspaceName: string
}

export function LeaveWorkspaceSection({
  workspaceId,
  workspaceName,
}: LeaveWorkspaceSectionProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleLeave = async () => {
    setLoading(true)
    try {
      const res = await leaveWorkspace(workspaceId)
      if (res.success) {
        toast.success(`You have left "${workspaceName}" successfully.`)
        setIsOpen(false)
        
        // Transition gracefully to next workspace if available, otherwise onboarding
        if (res.data?.nextWorkspaceId) {
          document.cookie = `active_workspace_id=${res.data.nextWorkspaceId}; path=/; max-age=31536000; SameSite=Lax`
          window.location.href = "/dashboard"
        } else {
          window.location.href = "/onboarding"
        }
      } else {
        toast.error(res.error || "Failed to leave workspace.")
      }
    } catch {
      toast.error("Something went wrong.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-500/20 to-transparent" />
        
        <CardHeader className="flex flex-row items-start gap-4">
          <div className="rounded-xl bg-amber-500/10 p-2.5 border border-amber-500/20 shrink-0">
            <LogOut className="h-5 w-5 text-amber-500" />
          </div>
          <div className="space-y-1">
            <CardTitle>Leave Workspace</CardTitle>
            <CardDescription>
              Voluntarily leave this workspace. You will lose access to its dashboards and metrics instantly.
            </CardDescription>
          </div>
        </CardHeader>
        
        <CardContent>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border border-white/[0.04] bg-white/[0.01]">
            <p className="text-xs text-muted-foreground max-w-md">
              Leaving means your metrics will no longer be contributed to this workspace, and you won&apos;t be able to log back in unless invited again.
            </p>
            <Button
              type="button"
              variant="outline"
              className="border border-white/[0.06] hover:bg-red-500 hover:text-white transition-all font-semibold shrink-0 cursor-pointer"
              onClick={() => setIsOpen(true)}
            >
              Leave Workspace
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="border border-white/[0.08] bg-[#0c0c0e]/95 backdrop-blur-md max-w-md">
          <DialogHeader>
            <div className="mx-auto rounded-full bg-amber-500/10 p-3 border border-amber-500/20 w-fit mb-2">
              <LogOut className="h-6 w-6 text-amber-500" />
            </div>
            <DialogTitle className="text-center text-lg font-bold text-white">
              Leave Workspace &quot;{workspaceName}&quot;?
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              Are you sure you want to leave? You will lose all access to its projects, analytics, and session logs immediately. This action is irreversible.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-4">
            <Button
              type="button"
              variant="ghost"
              disabled={loading}
              onClick={() => setIsOpen(false)}
              className="text-muted-foreground hover:text-white"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={loading}
              onClick={handleLeave}
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 className="size-3.5 mr-2 animate-spin" />
                  Leaving...
                </>
              ) : (
                "Confirm & Leave"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
