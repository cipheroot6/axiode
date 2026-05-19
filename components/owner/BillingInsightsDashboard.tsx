"use client"

import { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"

const STORAGE_KEY = "devpulse-hourly-rate"

export function BillingInsightsDashboard({
  totalHighRiskSeconds,
}: {
  totalHighRiskSeconds: number
}) {
  const [hourlyRate, setHourlyRate] = useState<number>(100)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = parseInt(stored, 10)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (!isNaN(parsed) && parsed > 0) setHourlyRate(parsed)
    }
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted) {
      localStorage.setItem(STORAGE_KEY, String(hourlyRate))
    }
  }, [hourlyRate, mounted])

  const totalHours = totalHighRiskSeconds / 3600
  const potentialRevenue = totalHours * hourlyRate

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label
          htmlFor="hourly-rate"
          className="text-sm text-muted-foreground whitespace-nowrap"
        >
          Team hourly rate ($):
        </label>
        <Input
          id="hourly-rate"
          type="number"
          min={1}
          value={hourlyRate}
          onChange={(e) => {
            const val = parseInt(e.target.value, 10)
            if (!isNaN(val) && val > 0) setHourlyRate(val)
          }}
          className="w-24"
        />
        <span className="text-xs text-muted-foreground">
          Stored locally — never sent to server
        </span>
      </div>

      <div className="text-2xl font-bold">
        {mounted ? (
          <>
            If your devs bill at ${hourlyRate}/hr average:{" "}
            <span className="text-primary">
              {totalHighRiskSeconds > 0
                ? `${totalHours.toFixed(1)} unbilled hours = $${potentialRevenue.toFixed(2)}`
                : "No unbilled hours detected this week"}
            </span>{" "}
            in potential recovered revenue this week
          </>
        ) : (
          "Loading…"
        )}
      </div>
    </div>
  )
}
