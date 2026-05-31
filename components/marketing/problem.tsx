import Link from "next/link";
import { ArrowRight } from "lucide-react";

const stats = [
  {
    value: "33%",
    label: "of billable time forgotten",
    detail:
      "Manual time tracking captures only 67–68% of actual billable work on average. One third disappears before it reaches an invoice.",
    source: "Accelo / Memtime research",
  },
  {
    value: "$110K",
    label: "lost per employee per year",
    detail:
      "The average professional services firm loses approximately $110,000 in foregone revenue per employee annually due to untracked time.",
    source: "Accelo survey data",
  },
  {
    value: "47%",
    label: "weekly timesheet accuracy",
    detail:
      "Developers who log time once a week — the industry standard — operate at roughly 47% accuracy. Over half is reconstructed guesswork.",
    source: "AffinityLive via HBR Contributor Network",
  },
  {
    value: "23 min",
    label: "lost per interruption",
    detail:
      "After any interruption — including switching to a time tracker — it takes 23 minutes and 15 seconds to fully regain prior focus.",
    source: "Dr. Gloria Mark, UC Irvine (peer-reviewed)",
  },
];

export function Problem() {
  return (
    <section
      id="problem"
      className="relative overflow-hidden border-t border-white/[0.04] px-6 py-24"
    >
      <div className="pointer-events-none absolute left-1/2 top-0 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      <div className="mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/20">
            The Problem
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            The numbers behind the leak
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/40">
            Revenue leakage in development agencies is not a myth. It is a
            measurable, structural problem backed by independent research.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {stats.map((stat) => (
            <div
              key={stat.value}
              className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 transition-all hover:border-white/[0.1] hover:bg-white/[0.03]"
            >
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                <span className="text-4xl font-extrabold tracking-tight text-white">
                  {stat.value}
                </span>
                <span className="rounded-full border border-white/[0.06] px-2 py-0.5 text-[10px] text-white/25">
                  {stat.source}
                </span>
              </div>
              <p className="mb-2 text-sm font-semibold text-white/70">
                {stat.label}
              </p>
              <p className="text-sm leading-relaxed text-white/35">
                {stat.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-center gap-2 text-sm text-white/30 sm:flex-row">
          <span>Want the full data?</span>
          <Link
            href="https://medium.com/@cipheroot00/why-a-third-of-your-billable-hours-never-get-invoiced-3ea9305de191"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-white/50 underline-offset-4 transition hover:text-white hover:underline"
          >
            Read the full industry analysis
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
