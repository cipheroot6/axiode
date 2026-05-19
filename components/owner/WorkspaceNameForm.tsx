"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { updateWorkspaceName } from "@/actions/workspace"

export function WorkspaceNameForm({
  workspaceId,
  currentName,
}: {
  workspaceId: string
  currentName: string
}) {
  const [name, setName] = useState(currentName)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || trimmed === currentName) return

    setLoading(true)
    try {
      const result = await updateWorkspaceName(workspaceId, trimmed)
      if (!result.success) {
        toast.error(result.error)
      } else {
        toast.success("Workspace name updated.")
      }
    } catch {
      toast.error("Something went wrong.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-3">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={100}
        className="flex-1"
      />
      <Button type="submit" disabled={loading || !name.trim() || name.trim() === currentName}>
        {loading ? "Saving…" : "Save"}
      </Button>
    </form>
  )
}
