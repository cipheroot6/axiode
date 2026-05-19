import Link from "next/link"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { formatDuration } from "@/lib/utils"

type TeamMember = {
  userId: string
  role: "owner" | "member" | "viewer"
  name: string | null
  image: string | null
  email: string | null
  joinedAt: Date
  totalSeconds: number
  sessionCount: number
  topLanguage: string | null
  isActive: boolean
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

function DevCard({ member, maxSeconds }: { member: TeamMember; maxSeconds: number }) {
  const progressPct = maxSeconds > 0 ? Math.round((member.totalSeconds / maxSeconds) * 100) : 0

  return (
    <Link
      href={`/team/${member.userId}`}
      className="block rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 transition-all hover:border-white/[0.12] hover:bg-white/[0.04]"
    >
      <div className="flex items-start gap-4">
        <Avatar className="size-10">
          {member.image && <AvatarImage src={member.image} alt={member.name ?? ""} />}
          <AvatarFallback>{getInitials(member.name)}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium truncate">{member.name ?? "Unnamed"}</p>
            <Badge variant={member.role === "owner" ? "default" : "secondary"} className="text-[10px] h-5">
              {member.role}
            </Badge>
            <div
              className={`size-2 rounded-full shrink-0 ${member.isActive ? "bg-emerald-500" : "bg-muted-foreground/30"}`}
              title={member.isActive ? "Active today" : "Inactive"}
            />
          </div>
          <p className="text-sm text-muted-foreground truncate mt-0.5">{member.email}</p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-muted-foreground">Hours this week</span>
            <span className="font-medium">{formatDuration(member.totalSeconds)}</span>
          </div>
          <Progress value={progressPct} className="h-2" />
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {member.topLanguage && (
            <span className="rounded-md bg-white/[0.05] px-2 py-1 font-medium">{member.topLanguage}</span>
          )}
          <span>{member.sessionCount} sessions</span>
        </div>
      </div>
    </Link>
  )
}

export function TeamOverviewGrid({ members }: { members: TeamMember[] }) {
  const maxSeconds = Math.max(...members.map((m) => m.totalSeconds), 1)

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {members.map((member) => (
        <DevCard key={member.userId} member={member} maxSeconds={maxSeconds} />
      ))}
      {members.length === 0 && (
        <p className="text-sm text-muted-foreground col-span-full py-8 text-center">
          No team members found.
        </p>
      )}
    </div>
  )
}
