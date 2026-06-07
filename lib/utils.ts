import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDuration(seconds: number, includeSeconds = true): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60

  const parts: string[] = []
  if (h > 0) parts.push(`${h}h`)
  if (m > 0 || h > 0) parts.push(`${m}m`)
  if (includeSeconds || parts.length === 0) {
    parts.push(`${s}s`)
  }

  return parts.join(" ")
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date)
}

export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export function groupSessions<
  T extends {
    project: string | null
    durationSeconds: number
    startedAt: Date | string | number
    language?: string | null
  }
>(sessions: T[], gapMinutesThreshold = 30): T[] {
  const grouped: T[] = []

  for (const session of sessions) {
    let merged = false

    for (let i = grouped.length - 1; i >= 0; i--) {
      const g = grouped[i]
      const sameProject = g.project === session.project
      const sameUser = ('userId' in g && 'userId' in session) 
        ? g.userId === session.userId 
        : true

      if (sameProject && sameUser) {
        const gStart = new Date(g.startedAt).getTime()
        const sEnd = new Date(session.startedAt).getTime() + session.durationSeconds * 1000
        const gapMinutes = (gStart - sEnd) / (1000 * 60)

        if (gapMinutes <= gapMinutesThreshold) {
          g.durationSeconds += session.durationSeconds
          g.startedAt = session.startedAt
          if (!g.language && session.language) g.language = session.language
          merged = true
        }
        break
      }
    }

    if (!merged) {
      grouped.push({ ...session })
    }
  }

  return grouped.sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  )
}
