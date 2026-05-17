"use client"

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts"

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
]

type LanguageData = {
  language: string | null
  totalSeconds: number
}

export function LanguagePieChart({ data }: { data: LanguageData[] }) {
  const chartData = data
    .map((d) => ({
      name: d.language ?? "Unknown",
      value: d.totalSeconds,
    }))
    .filter((d) => d.value > 0)

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No language data yet
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
          dataKey="value"
        >
          {chartData.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value) => `${Math.round(Number(value) / 3600)}h`}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}
