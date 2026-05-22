"use client"

import { useMemo } from "react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { format, parseISO, subDays } from "date-fns"

type ActivityData = {
  date: string
  totalSeconds: number
}

function formatHours(hours: number): string {
  if (hours === 0) return "0h"
  const totalMinutes = Math.round(hours * 60)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

export function ActivityLineChart({ data, days = 30 }: { data: ActivityData[]; days?: number }) {
  const chartData = useMemo(() => {
    const dateMap = new Map<string, number>()
    data.forEach((d) => {
      if (d.date) {
        const dateStr = d.date.split("T")[0]
        dateMap.set(dateStr, d.totalSeconds)
      }
    })

    const result = []
    const today = new Date()
    for (let i = days - 1; i >= 0; i--) {
      const dateStr = subDays(today, i).toISOString().split("T")[0]
      const totalSeconds = dateMap.get(dateStr) ?? 0
      result.push({
        date: dateStr,
        hours: Math.round((totalSeconds / 3600) * 10) / 10,
      })
    }
    return result
  }, [data, days])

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
          padding={{ left: 16, right: 16 }}
        />
        <YAxis
          stroke="var(--border)"
          tick={{ fill: "var(--muted-foreground)" }}
          className="text-xs"
          tickFormatter={(v) => formatHours(Number(v))}
        />
        <Tooltip
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null
            const dateStr = typeof label === "string" ? label : ""
            let formattedLabel = dateStr
            try {
              formattedLabel = format(parseISO(dateStr), "MMM d, yyyy")
            } catch {}

            const hoursVal = Number(payload[0].value)
            return (
              <div className="rounded-lg border border-white/10 bg-[#111] px-3 py-2 text-xs shadow-xl text-left">
                <p className="font-semibold text-white mb-0.5">{formattedLabel}</p>
                <p className="text-muted-foreground">
                  Hours: {formatHours(hoursVal)}
                </p>
              </div>
            )
          }}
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
