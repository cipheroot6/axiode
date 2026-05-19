"use client"

import { useEffect, useState, useCallback } from "react"
import { FeedRow } from "./FeedRow"

type FeedRowData = {
  id: string
  userId: string
  name: string | null
  image: string | null
  project: string
  language: string
  durationSeconds: number
  source: "manual" | "github" | "ide"
  startedAt: Date
  endedAt: Date
  isLive: boolean
}

export function ActivityFeed({
  initial,
  workspaceId,
}: {
  initial: FeedRowData[]
  workspaceId: string
}) {
  const [rows, setRows] = useState<FeedRowData[]>(initial)
  const [paused, setPaused] = useState(false)

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/feed?workspaceId=${workspaceId}`)
      if (res.ok) {
        const data = await res.json()
        setRows(data)
      }
    } catch {
      void 0;
    }
  }, [workspaceId])

  useEffect(() => {
    if (paused) return
    const interval = setInterval(poll, 30_000)
    return () => clearInterval(interval)
  }, [poll, paused])

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Live feed refreshes every 30 seconds
        </p>
        <button
          onClick={() => setPaused(!paused)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {paused ? "Resume" : "Pause"}
        </button>
      </div>
      {rows.map((row) => (
        <FeedRow
          key={row.id}
          row={{
            ...row,
            startedAt: new Date(row.startedAt),
            endedAt: new Date(row.endedAt),
          }}
        />
      ))}
      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground py-8 text-center">
          No activity yet.
        </p>
      )}
    </div>
  )
}
