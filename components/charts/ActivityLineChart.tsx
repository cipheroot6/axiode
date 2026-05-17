"use client"

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { format, parseISO } from "date-fns"

type ActivityData = {
  date: string
  totalSeconds: number
}

export function ActivityLineChart({ data }: { data: ActivityData[] }) {
  const chartData = data
    .map((d) => ({
      date: d.date,
      hours: Math.round((d.totalSeconds / 3600) * 10) / 10,
    }))
    .sort((a, b) => a.date.localeCompare(b.date))

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No activity data yet
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey="date"
          tickFormatter={(d: string) => {
            try {
              return format(parseISO(d), "MMM d")
            } catch {
              return d
            }
          }}
          className="text-xs text-muted-foreground"
        />
        <YAxis className="text-xs text-muted-foreground" unit="h" />
        <Tooltip
          labelFormatter={(label) => {
            if (typeof label !== "string") return label
            try {
              return format(parseISO(label), "MMM d, yyyy")
            } catch {
              return label
            }
          }}
          formatter={(value) => [`${value}h`, "Hours"]}
        />
        <Line
          type="monotone"
          dataKey="hours"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
