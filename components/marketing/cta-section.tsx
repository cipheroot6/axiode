import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CTASection() {
  return (
    <section className="relative overflow-hidden border-t border-white/[0.04] px-6 py-24">
      <div className="pointer-events-none absolute left-1/2 top-0 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="animate-glow-pulse pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.02] blur-[120px]" />

      <div className="relative z-10 mx-auto max-w-3xl text-center">
        <h2 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
          Stop leaving revenue
          <br />
          on the table.
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-base text-white/40">
          Axiode captures the 33% of billable time your team is currently
          losing — silently, automatically, without a single timesheet.
        </p>

        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            href="/signup"
            prefetch={false}
            className="group inline-flex h-12 items-center gap-2 rounded-xl bg-white px-8 text-sm font-bold text-black transition-all hover:bg-white/90 hover:shadow-[0_0_40px_rgba(255,255,255,0.1)]"
          >
            Start your 7-day free trial
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/pricing"
            prefetch={false}
            className="inline-flex h-12 items-center rounded-xl border border-white/[0.08] px-8 text-sm font-semibold text-white/60 transition-all hover:border-white/[0.16] hover:text-white"
          >
            View pricing
          </Link>
        </div>

        <p className="mt-5 text-xs text-white/20">
          No credit card required · 7-day free trial · Cancel anytime
        </p>
      </div>
    </section>
  );
}
