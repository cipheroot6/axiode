"use client"

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts"

const COLORS = [
  "#6366f1", // indigo
  "#22d3ee", // cyan
  "#f59e0b", // amber
  "#34d399", // emerald
  "#f43f5e", // rose
  "#a78bfa", // violet
  "#fb923c", // orange
  "#38bdf8", // sky
]

type LanguageData = {
  language: string | null
  totalSeconds: number
}

function formatHours(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

export function LanguagePieChart({ data }: { data: LanguageData[] }) {
  const chartData = data
    .map((d) => ({
      name: d.language ?? "Unknown",
      value: Number(d.totalSeconds),
    }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value)

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
        No language data yet
      </div>
    )
  }

  const total = chartData.reduce((sum, d) => sum + d.value, 0)

  return (
    <div className="flex flex-col gap-4">
      {/* Donut — always centered, full width */}
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={95}
            paddingAngle={2}
            dataKey="value"
            nameKey="name"
            isAnimationActive={false}
          >
            {chartData.map((_, i) => (
              <Cell
                key={i}
                fill={COLORS[i % COLORS.length]}
                stroke="transparent"
              />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const entry = payload[0]
              const pct = Math.round((Number(entry.value) / total) * 100)
              return (
                <div className="rounded-lg border border-white/10 bg-[#111] px-3 py-2 text-xs shadow-xl">
                  <p className="font-semibold text-white mb-0.5">{entry.name}</p>
                  <p className="text-muted-foreground">
                    {formatHours(Number(entry.value))} · {pct}%
                  </p>
                </div>
              )
            }}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Legend — wraps responsively, no overflow on any screen size */}
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
        {chartData.map((entry, i) => {
          const pct = Math.round((entry.value / total) * 100)
          return (
            <div key={entry.name} className="flex items-center gap-1.5 min-w-0">
              <span
                className="shrink-0 size-2 rounded-full"
                style={{ background: COLORS[i % COLORS.length] }}
              />
              <span className="text-xs text-muted-foreground truncate">
                {entry.name}
              </span>
              <span className="text-xs text-white/50 shrink-0">{pct}%</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
