import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { formatDuration } from "@/lib/utils"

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

function getInitials(name: string | null): string {
  if (!name) return "?"
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000)
  if (seconds < 60) return "just now"
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function FeedRow({ row }: { row: FeedRowData }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] px-5 py-4 transition-all hover:border-white/[0.12]">
      <div className="relative">
        <Avatar className="size-9">
          {row.image && <AvatarImage src={row.image} alt={row.name ?? ""} />}
          <AvatarFallback>{getInitials(row.name)}</AvatarFallback>
        </Avatar>
        {row.isLive && (
          <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-background" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm truncate">{row.name ?? "Unnamed"}</span>
          <span className="text-xs text-muted-foreground">on</span>
          <span className="text-sm font-medium truncate">{row.project}</span>
          {row.isLive && (
            <span className="text-[10px] font-semibold text-emerald-500 uppercase tracking-wider">
              LIVE
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
          <Badge variant="secondary" className="text-[10px] h-5">
            {row.language}
          </Badge>
          <span>{formatDuration(row.durationSeconds, false)}</span>
          <span
            className={`capitalize ${
              row.source === "ide"
                ? "text-blue-400"
                : row.source === "github"
                  ? "text-purple-400"
                  : "text-muted-foreground"
            }`}
          >
            {row.source}
          </span>
        </div>
      </div>

      <div className="text-xs text-muted-foreground shrink-0 text-right">
        {timeAgo(new Date(row.endedAt))}
      </div>
    </div>
  )
}
