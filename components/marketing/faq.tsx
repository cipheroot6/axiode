"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    q: "Will developers push back on this?",
    a: "No. Axiode runs silently inside their existing IDE with no popups, prompts, timers to start, or interruptions of any kind. Developers never have to interact with it — which is precisely why it captures 91–95% of billable time compared to 67% with manual tools. The less they notice it, the better it works.",
  },
  {
    q: "Does Axiode access or transmit our code?",
    a: "No. Axiode captures activity metadata only — timestamps, project identifiers, file types, and session durations. It never reads, stores, or transmits actual code content. Your codebase stays entirely private and on your infrastructure. For full transparency, the IDE extension is open source — you can review exactly what it does at github.com/cipheroot6/axiode-vscode.",
    link: {
      label: "View the extension source code →",
      href: "https://github.com/cipheroot6/axiode-vscode",
    },
  },
  {
    q: "How accurate is the time tracking?",
    a: "Millisecond-accurate. Because Axiode captures activity in real time from inside the IDE, the data is a live telemetry record — not a memory-based reconstruction. This makes every time entry auditable and defensible if a client disputes an invoice.",
  },
  {
    q: "Will it slow down our developers' IDE?",
    a: "No. Axiode is built to run as a lightweight background process with negligible resource overhead. It has been tested across large monorepos and multi-project workspaces with no measurable impact on IDE performance.",
  },
  {
    q: "Can I export reports for client invoicing?",
    a: "Yes. Reports can be exported in multiple formats with full timestamps, project breakdowns, and developer-level detail. The data is structured specifically to support client invoicing and provide an unambiguous audit trail.",
  },
  {
    q: "What happens when my free trial ends?",
    a: "After your 7-day free trial, you choose a plan and continue from there. You can upgrade, downgrade, or cancel at any time from your dashboard. No contract, no commitment.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section
      id="faq"
      className="relative border-t border-white/[0.04] px-6 py-24"
    >
      <div className="pointer-events-none absolute left-1/2 top-0 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      <div className="mx-auto max-w-3xl">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/20">
            FAQ
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Common questions
          </h2>
        </div>

        <div className="space-y-2">
          {faqs.map((faq, i) => (
            <div
              key={i}
              className={`rounded-xl border transition-all ${
                open === i
                  ? "border-white/[0.1] bg-white/[0.03]"
                  : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.08]"
              }`}
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="text-sm font-medium text-white">
                  {faq.q}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-white/30 transition-transform duration-200 ${
                    open === i ? "rotate-180" : ""
                  }`}
                />
              </button>

              {open === i && (
                <div className="px-5 pb-5 space-y-3">
                  <p className="text-sm leading-relaxed text-white/40">
                    {faq.a}
                  </p>
                  {"link" in faq && faq.link && (
                    <a
                      href={faq.link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-xs text-white/40 underline underline-offset-4 transition hover:text-white"
                    >
                      {faq.link.label}
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
