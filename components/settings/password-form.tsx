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
import { toast } from "sonner"
import { changePassword, sendPasswordSetupVerificationCode } from "@/actions/profile"
import { Loader2, Eye, EyeOff, ShieldCheck, Mail, KeyRound } from "lucide-react"

interface PasswordFormProps {
  hasPassword: boolean
  userEmail: string
}

export function PasswordForm({ hasPassword, userEmail }: PasswordFormProps) {
  const [loading, setLoading] = useState(false)
  const [sendingCode, setSendingCode] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  // Show/Hide password states
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  // Cooldown timer for sending verification email
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function handleSendCode() {
    setSendingCode(true)
    try {
      const res = await sendPasswordSetupVerificationCode()
      if (res.success) {
        setCodeSent(true)
        setCooldown(60) // 1 minute cooldown
        toast.success("Verification code sent to your registered email.")
      } else {
        toast.error(res.error || "Failed to send verification code.")
      }
    } catch {
      toast.error("Something went wrong. Please try again.")
    } finally {
      setSendingCode(false)
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const currentPassword = formData.get("currentPassword") as string | null
    const verificationCode = formData.get("verificationCode") as string | null
    const newPassword = formData.get("newPassword") as string
    const confirmPassword = formData.get("confirmPassword") as string

    if (!newPassword || !confirmPassword) {
      toast.error("New password fields are required.")
      setLoading(false)
      return
    }

    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.")
      setLoading(false)
      return
    }

    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.")
      setLoading(false)
      return
    }

    if (hasPassword && !currentPassword) {
      toast.error("Current password is required.")
      setLoading(false)
      return
    }

    if (!hasPassword && !verificationCode) {
      toast.error("Verification code is required.")
      setLoading(false)
      return
    }

    try {
      const result = await changePassword(formData)
      if (!result.success) {
        toast.error(result.error || "Failed to update password.")
        return
      }
      toast.success("Password updated successfully.")
      // Reset form fields
      e.currentTarget.reset()
      setCodeSent(false)
    } catch {
      toast.error("Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
      {/* Top ambient security highlight */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      
      <CardHeader className="flex flex-row items-start gap-4">
        <div className="rounded-xl bg-primary/10 p-2.5 border border-primary/20 shrink-0">
          <KeyRound className="h-5 w-5 text-primary" />
        </div>
        <div className="space-y-1">
          <CardTitle>Security Settings</CardTitle>
          <CardDescription>
            {hasPassword 
              ? "Update your password periodically to keep your account secure." 
              : "Set up a credentials password to enable email and password login alongside OAuth."}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Verification code notice for OAuth users */}
        {!hasPassword && (
          <div className="p-4 rounded-xl border border-white/[0.04] bg-white/[0.01] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Identity Verification Required
              </div>
              <p className="text-xs text-muted-foreground max-w-md">
                Since your account is currently linked via Google or GitHub only, you must verify your identity by email to establish a password.
              </p>
            </div>
            
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={sendingCode || cooldown > 0}
              onClick={handleSendCode}
              className="h-9 font-semibold bg-white/[0.04] text-white hover:bg-white/[0.08]"
            >
              {sendingCode ? (
                <>
                  <Loader2 className="size-3.5 mr-2 animate-spin" />
                  Sending...
                </>
              ) : cooldown > 0 ? (
                `Resend in ${cooldown}s`
              ) : codeSent ? (
                "Resend Code"
              ) : (
                "Send Verification Code"
              )}
            </Button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Conditional Identity Verification Input */}
          {hasPassword ? (
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <div className="relative">
                <Input
                  id="currentPassword"
                  name="currentPassword"
                  type={showCurrent ? "text" : "password"}
                  placeholder="Enter current password"
                  required
                  disabled={loading}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-white transition-colors"
                  tabIndex={-1}
                >
                  {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="verificationCode">Verification Code</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/40" />
                <Input
                  id="verificationCode"
                  name="verificationCode"
                  type="text"
                  placeholder="6-digit verification code"
                  required
                  disabled={loading || !codeSent}
                  maxLength={6}
                  className="pl-10"
                />
              </div>
              <p className="text-[11px] text-muted-foreground/75">
                {codeSent 
                  ? `Code sent to ${userEmail}. Please check your inbox and spam folder.` 
                  : `Please click "Send Verification Code" above to authorize.`}
              </p>
            </div>
          )}

          {/* New Password */}
          <div className="space-y-2">
            <Label htmlFor="newPassword">New Password</Label>
            <div className="relative">
              <Input
                id="newPassword"
                name="newPassword"
                type={showNew ? "text" : "password"}
                placeholder="Minimum 8 characters"
                required
                disabled={loading || (!hasPassword && !codeSent)}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-white transition-colors"
                tabIndex={-1}
                disabled={!hasPassword && !codeSent}
              >
                {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirm ? "text" : "password"}
                placeholder="Confirm your new password"
                required
                disabled={loading || (!hasPassword && !codeSent)}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-white transition-colors"
                tabIndex={-1}
                disabled={!hasPassword && !codeSent}
              >
                {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <Button 
            type="submit" 
            disabled={loading || (!hasPassword && !codeSent)}
            className="w-full sm:w-auto font-semibold"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 mr-2 animate-spin" />
                {hasPassword ? "Updating Password..." : "Setting Password..."}
              </>
            ) : (
              hasPassword ? "Change Password" : "Set Password"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
