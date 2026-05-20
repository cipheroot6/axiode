import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function Hero() {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 pt-16">
      {/* Background effects */}
      <div className="dot-grid pointer-events-none absolute inset-0" />
      <div className="animate-glow-pulse pointer-events-none absolute left-1/2 top-1/3 h-[600px] w-[600px] rounded-full bg-white/[0.03] blur-[120px]" />

      {/* Radial fade edges */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,black_100%)]" />

      <div className="relative z-10 mx-auto max-w-5xl text-center">
        {/* Badge */}
        <div className="animate-fade-in-up mb-8 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 py-1.5 text-xs text-white/60 backdrop-blur-sm">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Now with GitHub Actions integration
        </div>

        {/* Headline */}
        <h1 className="animate-fade-in-up-delay-1 text-5xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
          See what your team
          <br />
          <span className="bg-gradient-to-r from-white via-white/80 to-white/50 bg-clip-text text-transparent">
            actually ships.
          </span>
        </h1>

        {/* Subheadline */}
        <p className="animate-fade-in-up-delay-2 mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/40 sm:text-xl">
          DevPulse gives agency owners real-time visibility into developer
          productivity — sessions, commits, and output — so you can make
          decisions with data, not guesswork.
        </p>

        {/* CTAs */}
        <div className="animate-fade-in-up-delay-3 mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            href="/signup"
            className="group inline-flex h-12 items-center gap-2 rounded-xl bg-white px-8 text-sm font-bold text-black transition-all hover:bg-white/90 hover:shadow-[0_0_30px_rgba(255,255,255,0.1)]"
          >
            Start Free Trial
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="#how-it-works"
            className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/[0.08] px-8 text-sm font-medium text-white/70 transition-all hover:border-white/[0.15] hover:text-white"
          >
            See How It Works
          </Link>
        </div>

        {/* Trust line */}
        <p className="animate-fade-in-up-delay-4 mt-12 text-xs text-white/25">
          No credit card required · 7-day free trial · Cancel anytime
        </p>
      </div>
    </section>
  );
}
