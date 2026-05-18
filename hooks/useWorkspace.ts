"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"

type Workspace = {
  id: string
  name: string
  slug: string
}

type UseWorkspaceResult = {
  workspace: Workspace | null
  isLoading: boolean
  error: string | null
}

export function useWorkspace(): UseWorkspaceResult {
  const { data: session } = useSession()
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session?.user?.id) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLoading(false)
      return
    }

    async function fetchWorkspace() {
      try {
        const res = await fetch("/api/user/workspace-status")
        if (!res.ok) {
          setError("Failed to fetch workspace")
          return
        }
        const data = await res.json()
        if (data.hasWorkspace) {
          setWorkspace({ id: "active", name: "My Workspace", slug: "my-workspace" })
        } else {
          setWorkspace(null)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load workspace")
      } finally {
        setIsLoading(false)
      }
    }

    fetchWorkspace()
  }, [session])

  return { workspace, isLoading, error }
}
