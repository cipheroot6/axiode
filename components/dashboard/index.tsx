import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Flame, Clock, Terminal, Activity } from "lucide-react"

interface DashboardOverviewProps {
  streak: number
  weeklyTotalSeconds: number
  topLanguage: string
  totalSessions: number
}

export function DashboardOverview({
  streak,
  weeklyTotalSeconds,
  topLanguage,
  totalSessions,
}: DashboardOverviewProps) {
  return (
    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
      {/* Coding Streak Card */}
      <Card className="relative overflow-hidden border border-white/[0.04] bg-[#0a0a0b] hover:border-white/[0.12] hover:shadow-[0_0_24px_rgba(249,115,22,0.04)] transition-all duration-300 transform hover:-translate-y-[2px] group">
        {/* Amber Glow Border Top */}
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-orange-500/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
          <CardTitle className="text-[11px] font-extrabold tracking-widest text-muted-foreground/60 uppercase">
            Coding Streak
          </CardTitle>
          <div className="bg-orange-500/10 p-2 rounded-xl border border-orange-500/20 group-hover:bg-orange-500/20 transition-all duration-300">
            <Flame className="size-4.5 text-orange-500" />
          </div>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-2">
          <div className="text-3xl font-extrabold tracking-tight text-white">{streak}</div>
          <p className="text-[11px] text-muted-foreground/50 mt-1 font-medium">consecutive days active</p>
        </CardContent>
      </Card>

      {/* Hours This Week Card */}
      <Card className="relative overflow-hidden border border-white/[0.04] bg-[#0a0a0b] hover:border-white/[0.12] hover:shadow-[0_0_24px_rgba(59,130,246,0.04)] transition-all duration-300 transform hover:-translate-y-[2px] group">
        {/* Blue Glow Border Top */}
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-500/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
          <CardTitle className="text-[11px] font-extrabold tracking-widest text-muted-foreground/60 uppercase">
            Hours This Week
          </CardTitle>
          <div className="bg-blue-500/10 p-2 rounded-xl border border-blue-500/20 group-hover:bg-blue-500/20 transition-all duration-300">
            <Clock className="size-4.5 text-blue-500" />
          </div>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-2">
          <div className="text-3xl font-extrabold tracking-tight text-white">
            {Math.round(weeklyTotalSeconds / 3600)}
          </div>
          <p className="text-[11px] text-muted-foreground/50 mt-1 font-medium">hours logged since Monday</p>
        </CardContent>
      </Card>

      {/* Top Language Card */}
      <Card className="relative overflow-hidden border border-white/[0.04] bg-[#0a0a0b] hover:border-white/[0.12] hover:shadow-[0_0_24px_rgba(139,92,246,0.04)] transition-all duration-300 transform hover:-translate-y-[2px] group">
        {/* Purple Glow Border Top */}
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
          <CardTitle className="text-[11px] font-extrabold tracking-widest text-muted-foreground/60 uppercase">
            Top Language
          </CardTitle>
          <div className="bg-violet-500/10 p-2 rounded-xl border border-violet-500/20 group-hover:bg-violet-500/20 transition-all duration-300">
            <Terminal className="size-4.5 text-violet-500" />
          </div>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-2">
          <div className="text-3xl font-extrabold tracking-tight text-white truncate">{topLanguage}</div>
          <p className="text-[11px] text-muted-foreground/50 mt-1 font-medium">most used in last 30 days</p>
        </CardContent>
      </Card>

      {/* Total Sessions Card */}
      <Card className="relative overflow-hidden border border-white/[0.04] bg-[#0a0a0b] hover:border-white/[0.12] hover:shadow-[0_0_24px_rgba(16,185,129,0.04)] transition-all duration-300 transform hover:-translate-y-[2px] group">
        {/* Green Glow Border Top */}
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
          <CardTitle className="text-[11px] font-extrabold tracking-widest text-muted-foreground/60 uppercase">
            Total Sessions
          </CardTitle>
          <div className="bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/20 group-hover:bg-emerald-500/20 transition-all duration-300">
            <Activity className="size-4.5 text-emerald-500" />
          </div>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-2">
          <div className="text-3xl font-extrabold tracking-tight text-white">{totalSessions}</div>
          <p className="text-[11px] text-muted-foreground/50 mt-1 font-medium">all-time logged sessions</p>
        </CardContent>
      </Card>
    </div>
  )
}
