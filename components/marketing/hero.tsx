"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

export function Hero() {
  const [devs, setDevs] = useState("");
  const [rate, setRate] = useState("");

  const leak =
    devs && rate
      ? Math.round(
          parseFloat(devs) * parseFloat(rate) * 2000 * 0.33
        ).toLocaleString("en-US")
      : null;

  return (
    <section className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-6 pt-16">
      <div className="dot-grid pointer-events-none absolute inset-0" />
      <div className="animate-glow-pulse pointer-events-none absolute left-1/2 top-1/3 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.025] blur-[140px]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,black_100%)]" />

      <div className="relative z-10 mx-auto w-full max-w-5xl text-center">
        <div className="animate-fade-in-up mb-8 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 py-1.5 text-xs text-white/50 backdrop-blur-sm">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Backed by third-party industry research
        </div>

        <h1 className="animate-fade-in-up-delay-1 text-center text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-6xl sm:leading-[1.05] lg:text-7xl">
          Your developers are working
          <br />
          <span className="bg-gradient-to-r from-white via-white/80 to-white/40 bg-clip-text text-transparent">
            hours you&apos;re not getting paid for.
          </span>
        </h1>

        <p className="animate-fade-in-up-delay-2 mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/40">
          Axiode captures every billable minute silently inside your
          developers&apos; IDE — no timesheets, no manual entry, no pushback.
          The missing 33% gets captured before anyone has to remember it.
        </p>

        {/* Calculator */}
        <div className="animate-fade-in-up-delay-3 mx-auto mt-12 w-full max-w-xl rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 text-left backdrop-blur-sm">
          <p className="mb-4 text-center text-sm font-medium text-white/60">
            Calculate your agency&apos;s annual revenue leak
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
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder-white/20 outline-none transition focus:border-white/20 focus:bg-white/[0.06]"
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
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder-white/20 outline-none transition focus:border-white/20 focus:bg-white/[0.06]"
              />
            </div>
          </div>

          <div
            className={`mt-4 rounded-lg border px-4 py-3 transition-all duration-300 ${
              leak
                ? "border-white/[0.12] bg-white/[0.04]"
                : "border-white/[0.04] bg-white/[0.02]"
            }`}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-white/30">
                  Estimated annual revenue leak
                </p>
                <p className="mt-0.5 text-[10px] text-white/20">
                  Based on 33% industry-average untracked rate · AffinityLive / Accelo research
                </p>
              </div>
              <div className="shrink-0 text-right">
                {leak ? (
                  <p className="whitespace-nowrap text-2xl font-extrabold text-white">
                    ${leak}
                  </p>
                ) : (
                  <p className="whitespace-nowrap text-xl font-bold text-white/15">$—</p>
                )}
              </div>
            </div>
          </div>

          <Link
            href="/signup"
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
