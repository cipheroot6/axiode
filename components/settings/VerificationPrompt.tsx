"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Mail, Loader2, CheckCircle } from "lucide-react"
import { sendVerificationEmailAction } from "@/actions/profile"
import { toast } from "sonner"

export function VerificationPrompt({
  emailVerified,
  role,
}: {
  emailVerified: boolean
  role: string
}) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    if (role !== "primary_owner" || emailVerified) return

    const key = "last_email_verify_prompt_date"
    const today = new Date().toISOString().split("T")[0] // YYYY-MM-DD
    const lastPromptDate = localStorage.getItem(key)

    if (lastPromptDate !== today) {
      setOpen(true)
    }
  }, [role, emailVerified])

  async function handleSend() {
    setLoading(true)
    try {
      const res = await sendVerificationEmailAction()
      if (res && !res.success) {
        toast.error(res.error)
      } else {
        setSent(true)
        toast.success("Verification link sent to your inbox!")
        const today = new Date().toISOString().split("T")[0]
        localStorage.setItem("last_email_verify_prompt_date", today)
        setTimeout(() => {
          setOpen(false)
        }, 3000)
      }
    } catch {
      toast.error("Failed to send verification email.")
    } finally {
      setLoading(false)
    }
  }

  function handleDismiss() {
    const today = new Date().toISOString().split("T")[0]
    localStorage.setItem("last_email_verify_prompt_date", today)
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen && !loading) handleDismiss()
      }}
    >
      <DialogContent className="border border-white/10 bg-neutral-950 p-6 rounded-2xl max-w-sm">
        <DialogHeader className="space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            {sent ? (
              <CheckCircle className="h-6 w-6 text-emerald-500 animate-bounce" />
            ) : (
              <Mail className="h-6 w-6 text-primary animate-pulse" />
            )}
          </div>
          <DialogTitle className="text-lg font-bold text-white text-center">
            {sent ? "Link Sent!" : "Verify Your Email"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground/80 leading-relaxed text-center">
            {sent ? (
              "Check your email inbox for the confirmation link to complete your verification."
            ) : (
              "As a primary owner, verifying your email ensures the security of your workspace settings and administrative features."
            )}
          </DialogDescription>
        </DialogHeader>
        {!sent && (
          <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-6 pt-4 border-t border-white/[0.06] -mx-6 -mb-6 px-6 bg-white/[0.01]">
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={handleDismiss}
              className="h-10 px-4 border-white/10 bg-white/[0.02] hover:bg-white/[0.08] w-full sm:w-auto"
            >
              Remind Me Later
            </Button>
            <Button
              type="button"
              disabled={loading}
              onClick={handleSend}
              className="h-10 px-4 font-semibold bg-primary text-primary-foreground hover:bg-primary/95 flex-1 flex items-center justify-center gap-1.5 w-full sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending Link...
                </>
              ) : (
                "Send Link"
              )}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
