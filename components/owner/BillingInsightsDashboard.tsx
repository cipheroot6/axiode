"use client"

import { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"

const STORAGE_KEY = "axiode-hourly-rate"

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

  const formatCurrency = (val: number) => {
    return val.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <label
          htmlFor="hourly-rate"
          className="text-xs font-semibold text-white/50 tracking-wider uppercase whitespace-nowrap"
        >
          Team hourly rate ($)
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
          className="h-7 w-16 text-center rounded-md border border-white/[0.08] bg-white/[0.04] px-2 text-xs font-semibold text-white placeholder-white/20 outline-none transition focus:border-white/20 focus:bg-white/[0.06] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
      </div>

      {mounted ? (
        totalHighRiskSeconds > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Monthly Recovery Card */}
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 backdrop-blur-sm">
              <p className="text-xs font-semibold text-white/40 tracking-wider uppercase">
                Projected Monthly Recovery
              </p>
              <p className="mt-2 text-3xl font-black text-emerald-400">
                {formatCurrency(potentialRevenue * 4.33)}
              </p>
              <p className="mt-1.5 text-xs text-white/40 leading-relaxed">
                At <span className="text-white/60 font-semibold">${hourlyRate}/hr</span>, capturing this week&apos;s <span className="text-white/60 font-semibold">{totalHours.toFixed(1)} unbilled hours</span> scales to a significant monthly impact.
              </p>
            </div>

            {/* Annual Projected Card */}
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 backdrop-blur-sm">
              <p className="text-xs font-semibold text-white/40 tracking-wider uppercase">
                Projected Annual Recovery
              </p>
              <p className="mt-2 text-3xl font-black text-emerald-400">
                {formatCurrency(potentialRevenue * 52)}
              </p>
              <p className="mt-1.5 text-xs text-white/40 leading-relaxed">
                Scaled over 52 weeks, capturing this leak represents a massive impact of recovered revenue.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-white/[0.04] bg-white/[0.01] p-6 text-center">
            <span className="text-sm text-white/40">Start logging sessions to analyze high-risk unbilled work.</span>
          </div>
        )
      ) : (
        <div className="flex items-center justify-center py-6">
          <span className="text-sm text-white/20 animate-pulse">Loading analysis…</span>
        </div>
      )}
    </div>
  )
}
