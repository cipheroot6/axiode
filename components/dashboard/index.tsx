import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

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
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Coding Streak</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{streak}</div>
          <p className="text-xs text-muted-foreground">consecutive days</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Hours This Week</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">
            {Math.round(weeklyTotalSeconds / 3600)}
          </div>
          <p className="text-xs text-muted-foreground">hours logged</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Top Language</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold truncate">{topLanguage}</div>
          <p className="text-xs text-muted-foreground">last 30 days</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{totalSessions}</div>
          <p className="text-xs text-muted-foreground">all time</p>
        </CardContent>
      </Card>
    </div>
  )
}
