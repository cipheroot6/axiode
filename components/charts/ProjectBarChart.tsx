"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"

type ProjectData = {
  project: string
  totalSeconds: number
  sessionCount: number
}

export function ProjectBarChart({ data }: { data: ProjectData[] }) {
  const chartData = data
    .map((d) => ({
      project: d.project,
      hours: Math.round((d.totalSeconds / 3600) * 10) / 10,
      sessions: d.sessionCount,
    }))
    .sort((a, b) => b.hours - a.hours)

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No project data yet
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 40)}>
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ left: 120, right: 40 }}
      >
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" horizontal={false} />
        <XAxis type="number" className="text-xs text-muted-foreground" unit="h" />
        <YAxis
          type="category"
          dataKey="project"
          className="text-xs text-muted-foreground"
          width={110}
        />
        <Tooltip
          formatter={(value) => [`${value}h`, "Hours"]}
          labelFormatter={(label) => label}
        />
        <Bar
          dataKey="hours"
          fill="hsl(var(--primary))"
          radius={[0, 4, 4, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
