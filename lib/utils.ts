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

const defaultDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
})

export function formatDate(date: Date | string | number): string {
  const d = new Date(date)
  return defaultDateFormatter.format(d)
}

// Memoised timezone validator — creating Intl.DateTimeFormat just to validate is
// moderately expensive and called on every DB query that takes a timezone argument.
// The set of timezones seen at runtime is tiny (one per user session), so a Map is fine.
const _tzCache = new Map<string, boolean>()

export function isValidTimezone(tz: string): boolean {
  const cached = _tzCache.get(tz)
  if (cached !== undefined) return cached
  let valid: boolean
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz })
    valid = true
  } catch {
    valid = false
  }
  _tzCache.set(tz, valid)
  return valid
}

export function groupSessions<
  T extends {
    project: string | null
    durationSeconds: number
    startedAt: Date | string | number
    language?: string | null
  }
>(sessions: T[], gapMinutesThreshold = 30): T[] {
  const grouped: (T & { _endTimeMs: number })[] = []
  
  // Track the most recent session reference per user+project to avoid O(N^2) inner loops
  const lastSessionMap = new Map<string, T & { _endTimeMs: number }>()

  for (const session of sessions) {
    const userId = 'userId' in session ? String(session.userId) : 'default'
    const project = session.project ?? 'null'
    const key = `${userId}:${project}`
    
    const lastSession = lastSessionMap.get(key)
    const sessionStartMs = new Date(session.startedAt).getTime()
    const sessionEndMs = sessionStartMs + session.durationSeconds * 1000

    if (lastSession) {
      const gStartMs = new Date(lastSession.startedAt).getTime()
      const gapMinutes = (gStartMs - sessionEndMs) / (1000 * 60)

      if (gapMinutes <= gapMinutesThreshold) {
        // Merge into the existing grouped session
        lastSession.durationSeconds += session.durationSeconds
        lastSession.startedAt = session.startedAt
        lastSession._endTimeMs = Math.max(lastSession._endTimeMs, sessionEndMs)
        if (!lastSession.language && session.language) {
          lastSession.language = session.language
        }
        continue
      }
    }

    // If not merged, add as a new group
    const newGroup = { ...session, _endTimeMs: sessionEndMs }
    grouped.push(newGroup)
    lastSessionMap.set(key, newGroup)
  }

  // Remove the temporary _endTimeMs property and sort
  return grouped
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    .map(({ _endTimeMs, ...rest }) => rest as unknown as T)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
}
