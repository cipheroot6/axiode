"use client"

import { useMemo } from "react"
import { subDays, format, eachDayOfInterval, startOfDay } from "date-fns"

type HeatmapData = {
  date: string
  totalSeconds: number
}

function getIntensity(seconds: number, max: number): string {
  if (seconds === 0) return "bg-muted"
  const ratio = seconds / max
  if (ratio > 0.75) return "bg-primary"
  if (ratio > 0.5) return "bg-primary/70"
  if (ratio > 0.25) return "bg-primary/40"
  return "bg-primary/20"
}

export function ActivityHeatmap({
  data,
  days = 52,
}: {
  data: HeatmapData[]
  days?: number
}) {
  const cellSize = 14

  const heatmap = useMemo(() => {
    const today = startOfDay(new Date())
    const start = subDays(today, days * 7)
    const allDays = eachDayOfInterval({ start, end: today })

    const dataMap = new Map(data.map((d) => [d.date, d.totalSeconds]))
    const maxSeconds = Math.max(...data.map((d) => d.totalSeconds), 1)

    // Group by weeks for the grid
    const weeks: { date: Date; seconds: number; intensity: string }[][] = []
    let currentWeek: { date: Date; seconds: number; intensity: string }[] = []

    for (const day of allDays) {
      const dateStr = format(day, "yyyy-MM-dd")
      const seconds = dataMap.get(dateStr) ?? 0
      currentWeek.push({
        date: day,
        seconds,
        intensity: getIntensity(seconds, maxSeconds),
      })

      if (day.getDay() === 6) {
        weeks.push(currentWeek)
        currentWeek = []
      }
    }
    if (currentWeek.length > 0) weeks.push(currentWeek)

    return weeks
  }, [data, days])

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-thin">
        <div className="flex gap-[2px] min-w-[730px]">
          {heatmap.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[2px]">
              {week.map((day, di) => (
                <div
                  key={di}
                  className={`rounded-[2px] transition-all hover:ring-1 hover:ring-white/30 cursor-pointer ${day.intensity}`}
                  style={{ width: cellSize, height: cellSize }}
                  title={`${format(day.date, "MMM d, yyyy")}: ${Math.round(day.seconds / 60)} min`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground/60 select-none">
        <span>Less</span>
        <div className="flex gap-[2px]">
          <div className="size-3 rounded-sm bg-muted" />
          <div className="size-3 rounded-sm bg-primary/20" />
          <div className="size-3 rounded-sm bg-primary/40" />
          <div className="size-3 rounded-sm bg-primary/70" />
          <div className="size-3 rounded-sm bg-primary" />
        </div>
        <span>More</span>
      </div>
    </div>
  )
}
