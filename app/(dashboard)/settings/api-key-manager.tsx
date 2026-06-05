"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Card, CardContent } from "@/components/ui/card"
import { Copy, RefreshCw, Loader2, Eye, EyeOff } from "lucide-react"
import { useEffect } from "react"
import { getOrCreateApiKey, rotateApiKey, syncExistingApiKey } from "@/actions/api-keys"
import { toast } from "sonner"

function formatDate(date: Date | null): string {
  if (!date) return "Never"
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).format(date)
}

export function ApiKeyManager({
  initialKey,
  lastUsedAt: initialLastUsedAt,
}: {
  initialKey: string | null
  lastUsedAt: Date | null
}) {
  const [apiKey, setApiKey] = useState<string | null>(initialKey)
  const [lastUsedAt, setLastUsedAt] = useState<Date | null>(initialLastUsedAt)
  const [copyLabel, setCopyLabel] = useState("Copy")
  const [isRotating, setIsRotating] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [showConfirmRotate, setShowConfirmRotate] = useState(false)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    if (initialKey) {
      syncExistingApiKey().catch(console.error)
    }
  }, [initialKey])

  async function handleGenerate() {
    setIsGenerating(true)
    try {
      const result = await getOrCreateApiKey()
      if (result.success && result.data) {
        setApiKey(result.data.rawKey)
        setLastUsedAt(result.data.lastUsedAt)
        toast.success("API key generated successfully.")
      } else if (!result.success) {
        toast.error(result.error)
      }
    } catch {
      toast.error("Failed to generate API key. Please try again.")
    } finally {
      setIsGenerating(false)
    }
  }

  async function handleRotate() {
    setIsRotating(true)
    setShowConfirmRotate(false)
    try {
      const result = await rotateApiKey()
      if (result.success && result.data) {
        setApiKey(result.data.rawKey)
        setLastUsedAt(null)
        setIsVisible(true)
        toast.success("API key rotated successfully.")
      } else if (!result.success) {
        toast.error(result.error)
      }
    } catch {
      toast.error("Failed to rotate key. Please try again.")
    } finally {
      setIsRotating(false)
    }
  }

  async function handleCopy() {
    if (apiKey) {
      await navigator.clipboard.writeText(apiKey)
      setCopyLabel("Copied!")
      setTimeout(() => setCopyLabel("Copy"), 2000)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold">API Key</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Your unique key to authenticate with the Axiode IDE extensions.
          </p>
        </div>
      </div>

      {!apiKey ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-8">
            <p className="text-sm text-muted-foreground mb-4">
              You haven&apos;t generated an API key yet.
            </p>
            <Button onClick={handleGenerate} disabled={isGenerating}>
              {isGenerating ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                "Generate API Key"
              )}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Input
                type={isVisible ? "text" : "password"}
                value={apiKey}
                readOnly
                className="pr-10 font-mono text-sm"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute right-1 top-1/2 -translate-y-1/2"
                onClick={() => setIsVisible(!isVisible)}
              >
                {isVisible ? (
                  <EyeOff className="size-4 text-muted-foreground" />
                ) : (
                  <Eye className="size-4 text-muted-foreground" />
                )}
              </Button>
            </div>
            <Button variant="outline" onClick={handleCopy}>
              <Copy className="size-4 mr-2" />
              {copyLabel}
            </Button>
            <Button variant="outline" onClick={() => setShowConfirmRotate(true)}>
              <RefreshCw className="size-4 mr-2" />
              Rotate
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Last used: {formatDate(lastUsedAt)}
          </p>
        </div>
      )}

      <Dialog open={showConfirmRotate} onOpenChange={setShowConfirmRotate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rotate API Key</DialogTitle>
            <DialogDescription>
              Are you sure you want to rotate your API key? Your current key will
              stop working immediately, and you will need to update it in all of
              your IDE extensions.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmRotate(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRotate}
              disabled={isRotating}
            >
              {isRotating ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  Rotating...
                </>
              ) : (
                "Rotate Key"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
