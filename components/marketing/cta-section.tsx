import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CTASection() {
  return (
    <section className="relative overflow-hidden border-y border-white/[0.04] px-6 py-24">
      {/* Background glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[400px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.02] blur-[100px]" />

      <div className="relative z-10 mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
          Stop guessing.
          <br />
          Start shipping with clarity.
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-base text-white/35">
          Join 1,200+ engineering teams who use DevPulse to track output,
          eliminate waste, and prove their value to clients.
        </p>
        <div className="mt-10">
          <Link
            href="/signup"
            className="group inline-flex h-12 items-center gap-2 rounded-xl bg-white px-8 text-sm font-bold text-black transition-all hover:bg-white/90 hover:shadow-[0_0_30px_rgba(255,255,255,0.1)]"
          >
            Start Your Free Trial
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <p className="mt-4 text-xs text-white/20">
          No credit card required · Setup in under 2 minutes
        </p>
      </div>
    </section>
  );
}
