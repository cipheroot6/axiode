"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { deleteWorkspace, sendWorkspaceDeleteCode } from "@/actions/workspace"
import { Loader2, AlertTriangle, Mail } from "lucide-react"

interface DeleteWorkspaceSectionProps {
  workspaceId: string
  workspaceName: string
  ownerEmail: string
}

export function DeleteWorkspaceSection({
  workspaceId,
  workspaceName,
  ownerEmail,
}: DeleteWorkspaceSectionProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [sendingCode, setSendingCode] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  const [otpCode, setOtpCode] = useState("")
  const [typedName, setTypedName] = useState("")

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const handleSendCode = async () => {
    setSendingCode(true)
    try {
      const res = await sendWorkspaceDeleteCode(workspaceId)
      if (res.success) {
        setCodeSent(true)
        setCooldown(60)
        toast.success("Security verification code sent to your email.")
      } else {
        toast.error(res.error || "Failed to send verification code.")
      }
    } catch {
      toast.error("Something went wrong.")
    } finally {
      setSendingCode(false)
    }
  }

  const handleDelete = async () => {
    if (typedName.trim() !== workspaceName) {
      toast.error("The typed workspace name does not match.")
      return
    }
    if (!otpCode.trim()) {
      toast.error("Verification code is required.")
      return
    }

    setLoading(true)
    try {
      const res = await deleteWorkspace(workspaceId, typedName, otpCode)
      if (res.success) {
        toast.success("Workspace deleted successfully.")
        setIsOpen(false)
        // Redirect to onboarding
        window.location.href = "/onboarding"
      } else {
        toast.error(res.error || "Failed to delete workspace.")
      }
    } catch {
      toast.error("Failed to delete workspace. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Card className="border border-red-500/10 bg-[#0a0a0b] overflow-hidden relative">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-500/20 to-transparent" />
        
        <CardHeader className="flex flex-row items-start gap-4">
          <div className="rounded-xl bg-red-500/10 p-2.5 border border-red-500/20 shrink-0">
            <AlertTriangle className="h-5 w-5 text-red-500 animate-pulse" />
          </div>
          <div className="space-y-1">
            <CardTitle className="text-red-500">Danger Zone</CardTitle>
            <CardDescription>
              Permanently delete this workspace and all associated developer metrics, sessions, integrations, and invites.
            </CardDescription>
          </div>
        </CardHeader>
        
        <CardContent>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border border-red-500/10 bg-red-500/[0.01]">
            <p className="text-xs text-muted-foreground max-w-md">
              Deleting this workspace is irreversible. All access logs, reports, and team permissions will be instantly wiped out.
            </p>
            <Button
              type="button"
              variant="destructive"
              className="bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition-all font-semibold shrink-0"
              onClick={() => {
                setIsOpen(true)
                setCodeSent(false)
                setOtpCode("")
                setTypedName("")
              }}
            >
              Delete Workspace
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="border border-white/[0.08] bg-[#0c0c0e]/95 backdrop-blur-md max-w-md">
          <DialogHeader>
            <div className="mx-auto rounded-full bg-red-500/10 p-3 border border-red-500/20 w-fit mb-2">
              <AlertTriangle className="h-6 w-6 text-red-500" />
            </div>
            <DialogTitle className="text-center text-lg font-bold text-white">
              Delete Workspace &quot;{workspaceName}&quot;?
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              This action is extremely destructive and cannot be undone. All coding sessions, billing subscriptions, and connected integrations will be permanently destroyed.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 my-2">
            {/* OTP Step */}
            <div className="p-3.5 rounded-xl border border-white/[0.04] bg-white/[0.01] flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Mail className="size-3.5 text-primary" />
                  Security Verification Code
                </span>
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={sendingCode || cooldown > 0}
                  onClick={handleSendCode}
                  className="h-7 text-[10px] font-semibold bg-white/[0.04] hover:bg-white/[0.08] text-white"
                >
                  {sendingCode ? (
                    <Loader2 className="size-3 animate-spin mr-1" />
                  ) : cooldown > 0 ? (
                    `Resend in ${cooldown}s`
                  ) : codeSent ? (
                    "Resend"
                  ) : (
                    "Send Code"
                  )}
                </Button>
              </div>

              {codeSent && (
                <div className="space-y-1">
                  <Input
                    placeholder="Enter 6-digit code"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    maxLength={6}
                    disabled={loading}
                    className="text-center tracking-widest font-mono text-sm"
                  />
                  <p className="text-[10px] text-muted-foreground/60 text-center">
                    Sent to {ownerEmail}. Check your inbox and spam folder.
                  </p>
                </div>
              )}
            </div>

            {/* Workspace Name Step */}
            {codeSent && (
              <div className="space-y-2">
                <Label htmlFor="confirmName" className="text-xs text-muted-foreground">
                  To confirm, type the exact name of the workspace: <span className="font-semibold text-white">&quot;{workspaceName}&quot;</span>
                </Label>
                <Input
                  id="confirmName"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  placeholder="Type workspace name"
                  disabled={loading}
                  className="text-xs"
                />
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2">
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
              disabled={loading || !codeSent || typedName.trim() !== workspaceName || otpCode.length !== 6}
              onClick={handleDelete}
              className="bg-red-500 hover:bg-red-600 font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 className="size-3.5 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Permanently Delete"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
