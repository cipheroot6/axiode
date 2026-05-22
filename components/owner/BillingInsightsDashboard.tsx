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

      <div className="space-y-2 text-base text-muted-foreground">
        {mounted ? (
          totalHighRiskSeconds > 0 ? (
            <>
              <p>
                At an average rate of{" "}
                <span className="font-semibold text-white">${hourlyRate}/hr</span>,
                the <span className="font-semibold text-white">{totalHours.toFixed(1)} unbilled hours</span> represent{" "}
                <span className="font-semibold text-primary">${potentialRevenue.toFixed(2)}</span>{" "}
                in potential recovered revenue this week.
              </p>
              <p className="text-sm text-muted-foreground/80">
                Projected annually, this represents{" "}
                <span className="font-semibold text-primary">${(potentialRevenue * 52).toFixed(2)}</span>{" "}
                in potential recovered revenue.
              </p>
            </>
          ) : (
            <span>Start using to get analysis.</span>
          )
        ) : (
          "Loading…"
        )}
      </div>
    </div>
  )
}
