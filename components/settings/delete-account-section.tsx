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
import { toast } from "sonner"
import { deleteAccount } from "@/actions/profile"
import { signOut } from "next-auth/react"
import { ShieldAlert, Loader2 } from "lucide-react"

export function DeleteAccountSection() {
  const [confirming, setConfirming] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleDelete() {
    setLoading(true)
    try {
      const result = await deleteAccount()
      if (!result.success) {
        toast.error(result.error)
        setLoading(false)
        setConfirming(false)
        return
      }
      toast.success("Account deleted successfully. Logging you out...")
      // Sign out completely and redirect to login page
      await signOut({ redirect: false })
      window.location.href = "/login"
    } catch {
      toast.error("Something went wrong. Please try again.")
      setLoading(false)
    }
  }

  return (
    <Card className="border border-red-500/20 bg-red-500/[0.01]">
      <CardHeader>
        <CardTitle className="text-red-500 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 animate-pulse" />
          Danger Zone
        </CardTitle>
        <CardDescription>
          Permanently delete your account and all associated workspace data. This action is irreversible.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {confirming ? (
          <div className="space-y-4">
            <div className="p-3 rounded-lg border border-red-500/20 bg-red-500/5 text-xs text-red-400 font-medium">
              Are you absolutely sure? All your session logs, billing details, API keys, and workspace memberships will be deleted forever.
            </div>
            <div className="flex gap-3">
              <Button
                variant="destructive"
                disabled={loading}
                onClick={handleDelete}
                className="h-10 px-4 bg-red-600 hover:bg-red-700 text-white font-semibold flex items-center gap-1.5"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting Account...
                  </>
                ) : (
                  "Yes, Delete My Account"
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={() => setConfirming(false)}
                className="h-10 px-4 border-white/10 bg-white/[0.03] hover:bg-white/[0.08]"
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="destructive"
            onClick={() => setConfirming(true)}
            className="h-10 px-4 bg-red-600 hover:bg-red-700 text-white font-semibold"
          >
            Delete Account
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
