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
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis
          dataKey="date"
          tickFormatter={(d: string) => {
            try {
              return format(parseISO(d), "MMM d")
            } catch {
              return d
            }
          }}
          stroke="var(--border)"
          tick={{ fill: "var(--muted-foreground)" }}
          className="text-xs"
        />
        <YAxis
          stroke="var(--border)"
          tick={{ fill: "var(--muted-foreground)" }}
          className="text-xs"
          unit="h"
        />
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
          stroke="var(--primary)"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
