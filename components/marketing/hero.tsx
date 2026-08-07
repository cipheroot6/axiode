"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

export function Hero() {
  const [devs, setDevs] = useState("");
  const [rate, setRate] = useState("");

  const parsedDevs = parseFloat(devs) || 0;
  const parsedRate = parseFloat(rate) || 0;

  // Constants
  const DAILY_MINUTES_LOST = 26;
  const WORKING_DAYS_PER_MONTH = 21;

  // New sequential calculation logic
  let dailyLeakPerDev: number | null = null;
  let monthlyLeakPerDev: number | null = null;
  let monthlyTeamLeak: number | null = null;

  if (devs && rate) {
    dailyLeakPerDev = (DAILY_MINUTES_LOST / 60) * parsedRate;
    monthlyLeakPerDev = dailyLeakPerDev * WORKING_DAYS_PER_MONTH;
    monthlyTeamLeak = monthlyLeakPerDev * parsedDevs;
  }

  const formatCurrency = (val: number | null) => 
    val !== null 
      ? val.toLocaleString("en-US", { maximumFractionDigits: 0 }) 
      : null;

  const formattedDaily = formatCurrency(dailyLeakPerDev);
  const formattedMonthlyDev = formatCurrency(monthlyLeakPerDev);
  const formattedMonthlyTeam = formatCurrency(monthlyTeamLeak);

  return (
    <section className="relative flex min-h-[100dvh] items-start justify-center overflow-hidden px-6 pt-32 sm:pt-40 pb-16">
      <div className="dot-grid pointer-events-none absolute inset-0" />
      <div className="animate-glow-pulse pointer-events-none absolute left-1/2 top-1/3 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.025] blur-[140px]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,black_100%)]" />

      <div className="relative z-10 mx-auto w-full max-w-5xl text-center">
        <h1 className="animate-fade-in-up-delay-1 text-center text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-6xl sm:leading-[1.05] lg:text-7xl">
          Your developers are working
          <br />
          <span className="bg-gradient-to-r from-white via-white/80 to-white/40 bg-clip-text text-transparent">
            hours you&apos;re not getting paid for
          </span>
        </h1>

        <p className="animate-fade-in-up-delay-2 mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/40">
          Agencies lose up to 33% of billable time to context switching. Axiode silently captures the lost minutes right inside your IDE—no timesheets, no pushback.
        </p>

        {/* Calculator */}
        <div className="animate-fade-in-up-delay-3 mx-auto mt-12 w-full max-w-xl rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 text-left backdrop-blur-sm">
          <p className="mb-4 text-center text-sm font-medium text-white/60">
            Calculate your agency&apos;s revenue leak
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-white/30">
                Number of developers
              </label>
              <input
                type="number"
                min="1"
                placeholder="e.g. 12"
                value={devs}
                onChange={(e) => setDevs(e.target.value)}
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder-white/20 outline-none transition focus:border-white/20 focus:bg-white/[0.06] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-white/30">
                Avg billing rate ($/hr)
              </label>
              <input
                type="number"
                min="1"
                placeholder="e.g. 150"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder-white/20 outline-none transition focus:border-white/20 focus:bg-white/[0.06] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          </div>

          <div
            className={`mt-4 rounded-xl border p-4 transition-all duration-300 ${
              formattedMonthlyTeam
                ? "border-white/[0.12] bg-white/[0.03]"
                : "border-white/[0.04] bg-white/[0.01]"
            }`}
          >
            {!formattedMonthlyTeam ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <p className="text-sm text-white/40">
                  Enter team size and billing rate to see the breakdown
                </p>
                <p className="mt-1 text-[10px] text-white/20">
                  Forget the 33% industry average. What if Axiode only catches a conservative 26 minutes of forgotten IDE work per day?
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Row 1: Daily leak per dev */}
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <div>
                    <p className="text-xs font-semibold text-white/80">
                      Conservative IDE leak
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/40">
                      Each dev forgets 26 min on avg daily.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-white/90">
                      ${formattedDaily}
                      <span className="text-[10px] font-normal text-white/40">
                        /day
                      </span>
                    </p>
                  </div>
                </div>

                {/* Row 2: Monthly leak per dev */}
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <div>
                    <p className="text-xs font-semibold text-white/80">
                      Monthly leak per dev
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/40">
                      Cost of one dev forgetting monthly (21 days).
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-white/90">
                      ${formattedMonthlyDev}
                      <span className="text-[10px] font-normal text-white/40">
                        /mo
                      </span>
                    </p>
                  </div>
                </div>

                {/* Row 3: Full Team Monthly Leak */}
                <div className="flex items-center justify-between bg-white/[0.02] -mx-4 -mb-4 rounded-b-xl border-t border-white/[0.08] p-4">
                  <div>
                    <p className="text-xs font-bold text-white">
                      Minimum monthly revenue recovered
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/40">
                      Total unbilled time saved for {parsedDevs} developers.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-black text-emerald-400">
                      ${formattedMonthlyTeam}
                      <span className="text-xs font-normal text-white/40">
                        /mo
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <Link
            href="/signup"
            prefetch={false}
            className="group mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-white text-sm font-bold text-black transition-all hover:bg-white/90"
          >
            Start your 7-day free trial
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>

          <p className="mt-3 text-center text-xs text-white/20">
            No credit card required · Cancel anytime
          </p>
        </div>
      </div>
    </section>
  );
}
