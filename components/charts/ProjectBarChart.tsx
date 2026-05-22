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

const BAR_HEIGHT = 36 // px per bar row
const MAX_ITEMS = 12 // cap to avoid runaway height

export function ProjectBarChart({ data }: { data: ProjectData[] }) {
  const chartData = data
    .map((d) => ({
      project: d.project,
      hours: Math.round((Number(d.totalSeconds) / 3600) * 10) / 10,
    }))
    // Descending: best project at top (leaderboard order)
    .sort((a, b) => b.hours - a.hours)
    .slice(0, MAX_ITEMS)

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
        No project data yet
      </div>
    )
  }

  const chartHeight = chartData.length * BAR_HEIGHT + 24 // rows + x-axis space

  return (
    <ResponsiveContainer width="100%" height={chartHeight}>
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 0, right: 48, left: 0, bottom: 0 }}
        barSize={20}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="var(--border)"
          horizontal={false}
        />
        <XAxis
          type="number"
          stroke="var(--border)"
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          unit="h"
        />
        <YAxis
          type="category"
          dataKey="project"
          stroke="transparent"
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          // Dynamically size the label column to the longest project name
          width={
            Math.min(
              Math.max(...chartData.map((d) => d.project.length)) * 7 + 8,
              160
            )
          }
        />
        <Tooltip
          cursor={{ fill: "var(--border)", opacity: 0.5 }}
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null
            return (
              <div className="rounded-lg border border-white/10 bg-[#111] px-3 py-2 text-xs shadow-xl">
                <p className="font-semibold text-white mb-0.5">{label}</p>
                <p className="text-muted-foreground">{payload[0].value}h</p>
              </div>
            )
          }}
        />
        <Bar
          dataKey="hours"
          fill="var(--primary)"
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
          label={{
            position: "right",
            formatter: (v: number) => `${v}h`,
            fill: "var(--muted-foreground)",
            fontSize: 11,
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
