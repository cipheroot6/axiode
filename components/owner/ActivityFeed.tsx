"use client"

import { FeedRow } from "./FeedRow"

type FeedRowData = {
  id: string
  userId: string
  name: string | null
  image: string | null
  project: string
  language: string
  durationSeconds: number
  source: "manual" | "ide"
  startedAt: Date
  endedAt: Date
  isLive: boolean
  isMicro?: boolean
  isOffHours?: boolean
}

export function ActivityFeed({
  initial,
  workspaceId,
}: {
  initial: FeedRowData[]
  workspaceId: string
}) {
  return (
    <div className="space-y-3">
      {initial.map((row) => (
        <FeedRow
          key={row.id}
          row={{
            ...row,
            startedAt: new Date(row.startedAt),
            endedAt: new Date(row.endedAt),
          }}
        />
      ))}
      {initial.length === 0 && (
        <p className="text-sm text-muted-foreground py-8 text-center">
          No activity yet.
        </p>
      )}
    </div>
  )
}
