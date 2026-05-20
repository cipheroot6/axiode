import { Link2, BarChart3, Zap } from "lucide-react";

const steps = [
  {
    number: "01",
    icon: Link2,
    title: "Connect",
    description:
      "Link your GitHub org and invite your team. Setup takes under two minutes — no code changes required.",
  },
  {
    number: "02",
    icon: BarChart3,
    title: "Track",
    description:
      "DevPulse automatically captures coding sessions, commits, PRs, and focus time across your entire team.",
  },
  {
    number: "03",
    icon: Zap,
    title: "Optimize",
    description:
      "Get actionable insights, identify bottlenecks, and generate client-ready reports that prove your team's value.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="relative border-y border-white/[0.04] px-6 py-24"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-white/20">
            How It Works
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Up and running in minutes
          </h2>
        </div>

        <div className="relative grid gap-8 md:grid-cols-3">
          {/* Connecting line */}
          <div className="animate-line-grow pointer-events-none absolute top-12 left-[16.67%] right-[16.67%] hidden h-px bg-gradient-to-r from-white/[0.04] via-white/[0.08] to-white/[0.04] md:block" />

          {steps.map((step) => (
            <div key={step.number} className="relative text-center">
              {/* Step circle */}
              <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
                <div className="absolute inset-0 rounded-full border border-white/[0.06] bg-white/[0.02]" />
                <step.icon className="relative z-10 h-8 w-8 text-white/50" />
              </div>

              {/* Number */}
              <div className="mb-2 text-xs font-mono text-white/20">
                {step.number}
              </div>

              <h3 className="mb-2 text-xl font-bold text-white">
                {step.title}
              </h3>
              <p className="mx-auto max-w-xs text-sm leading-relaxed text-white/35">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
