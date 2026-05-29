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
import { Copy, Trash2, Plus, X, Loader2 } from "lucide-react"
import { generateApiKey, revokeApiKey } from "@/actions/api-keys"
import { toast } from "sonner"

interface ApiKeyItem {
  id: string
  name: string
  lastUsedAt: Date | null
  createdAt: Date
}

function formatDate(date: Date | null): string {
  if (!date) return "Never"
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date)
}

export function ApiKeyManager({
  initialKeys,
}: {
  initialKeys: ApiKeyItem[]
}) {
  const [keys, setKeys] = useState<ApiKeyItem[]>(initialKeys)
  const [newKey, setNewKey] = useState<string | null>(null)
  const [showNameInput, setShowNameInput] = useState(false)
  const [copyLabel, setCopyLabel] = useState("Copy")
  const [isGenerating, setIsGenerating] = useState(false)
  const [revokingKeys, setRevokingKeys] = useState<Set<string>>(new Set())

  // Keep state synchronized with server-side revalidated props
  const [prevInitialKeys, setPrevInitialKeys] = useState<ApiKeyItem[]>(initialKeys)
  const hasChanged = initialKeys.length !== prevInitialKeys.length ||
    initialKeys.some((k, i) => k.id !== prevInitialKeys[i]?.id)

  if (hasChanged) {
    setKeys(initialKeys)
    setPrevInitialKeys(initialKeys)
  }

  async function handleGenerate(formData: FormData) {
    const name = formData.get("name") as string
    if (!name.trim()) return
    setIsGenerating(true)
    try {
      const result = await generateApiKey(name)
      if (result.success && result.data) {
        setNewKey(result.data.rawKey)
        setShowNameInput(false)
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

  async function handleRevoke(keyId: string) {
    setRevokingKeys((prev) => {
      const next = new Set(prev)
      next.add(keyId)
      return next
    })
    try {
      const result = await revokeApiKey(keyId)
      if (result.success) {
        setKeys((prev) => prev.filter((k) => k.id !== keyId))
        toast.success("API key revoked.")
      } else {
        toast.error(result.error)
      }
    } catch {
      toast.error("Failed to revoke key. Please try again.")
    } finally {
      setRevokingKeys((prev) => {
        const next = new Set(prev)
        next.delete(keyId)
        return next
      })
    }
  }

  async function handleCopy() {
    if (newKey) {
      await navigator.clipboard.writeText(newKey)
      setCopyLabel("Copied!")
      setTimeout(() => setCopyLabel("Copy"), 2000)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Developer Settings</h2>
        {!showNameInput && (
          <Button
            onClick={() => setShowNameInput(true)}
            size="sm"
          >
            <Plus className="size-4 mr-1" />
            Generate New Key
          </Button>
        )}
      </div>

      {showNameInput && (
        <form
          action={handleGenerate}
          className="flex items-center gap-2 mb-4"
        >
          <Input
            name="name"
            placeholder="e.g. VS Code — MacBook"
            className="max-w-xs"
            disabled={isGenerating}
            required
          />
          <Button type="submit" size="sm" disabled={isGenerating}>
            {isGenerating ? (
              <>
                <Loader2 className="size-4 mr-1.5 animate-spin" />
                Generating...
              </>
            ) : (
              "Generate"
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setShowNameInput(false)}
            disabled={isGenerating}
          >
            <X className="size-4" />
          </Button>
        </form>
      )}

      {keys.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No API keys yet.
        </p>
      ) : (
        <div className="space-y-2">
          {keys.map((key) => (
            <Card key={key.id} size="sm">
              <CardContent className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium text-sm">{key.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Last used: {formatDate(key.lastUsedAt)} &middot; Created:{" "}
                    {formatDate(key.createdAt)}
                  </p>
                </div>
                <Button
                  variant="destructive"
                  size="xs"
                  disabled={revokingKeys.has(key.id)}
                  onClick={() => handleRevoke(key.id)}
                >
                  {revokingKeys.has(key.id) ? (
                    <>
                      <Loader2 className="size-3 mr-1 animate-spin" />
                      Revoking...
                    </>
                  ) : (
                    <>
                      <Trash2 className="size-3 mr-1" />
                      Revoke
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={!!newKey}
        onOpenChange={(open) => {
          if (!open) {
            setNewKey(null)
            setCopyLabel("Copy")
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>API Key Generated</DialogTitle>
            <DialogDescription>
              Save this key — it won&apos;t be shown again.
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <code className="block w-full rounded-lg border bg-muted p-3 text-xs font-mono break-all">
              {newKey}
            </code>
          </div>
          <DialogFooter>
            <Button onClick={handleCopy} variant="outline">
              <Copy className="size-4 mr-1" />
              {copyLabel}
            </Button>
            <Button
              onClick={() => {
                setNewKey(null)
                setCopyLabel("Copy")
              }}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

