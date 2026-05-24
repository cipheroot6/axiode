const steps = [
  {
    number: "01",
    title: "Install the Axiode extension",
    description:
      "One-click install directly from your IDE marketplace. No complex setup, no permissions beyond your working directory. Your team is live in under two minutes.",
  },
  {
    number: "02",
    title: "Work exactly as you normally do",
    description:
      "Axiode runs silently in the background. No timers to start, no popups to dismiss, no interruptions to your flow state. Developers never know it is there — which is the point.",
  },
  {
    number: "03",
    title: "Review your dashboard and export invoices",
    description:
      "Every billable minute is automatically mapped to clients and projects in real time. When it is time to invoice, export a timestamped, auditable report your clients cannot dispute.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden border-t border-white/[0.04] px-6 py-24"
    >
      <div className="pointer-events-none absolute left-1/2 top-0 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      <div className="mx-auto max-w-4xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/20">
            How it works
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Up and running in 3 minutes
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/40">
            No workflow changes. No developer retraining. No new habits to
            enforce.
          </p>
        </div>

        <div className="relative space-y-4">
          {/* Connecting line */}
          <div className="pointer-events-none absolute left-[27px] top-10 h-[calc(100%-80px)] w-px bg-gradient-to-b from-white/10 via-white/[0.06] to-transparent" />

          {steps.map((step, i) => (
            <div
              key={step.number}
              className="group relative flex gap-6 rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 transition-all hover:border-white/[0.1] hover:bg-white/[0.03]"
              style={{ animationDelay: `${i * 0.1}s` }}
            >
              {/* Step number badge */}
              <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-black text-xs font-bold text-white/40 group-hover:border-white/20 group-hover:text-white/60">
                {step.number}
              </div>

              <div>
                <h3 className="mb-2 text-base font-semibold text-white">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-white/40">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
