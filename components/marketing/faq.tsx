"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    q: "How does the 7-day free trial work?",
    a: "Sign up with just your email — no credit card required. You get full access to all features on the Growth plan for 7 days. At the end of the trial, choose a plan or your account will be paused. No surprise charges, ever.",
  },
  {
    q: "What data do you collect from my developers?",
    a: "DevPulse tracks coding session duration, commit metadata (message, timestamp, file count), and PR activity via GitHub. We never read source code or store file contents. All data is encrypted at rest and in transit.",
  },
  {
    q: "Can I generate reports for my clients?",
    a: "Yes. Our Executive Reports feature lets you generate branded PDF reports showing team activity, sprint progress, and output metrics. It's the most popular feature among agency owners.",
  },
  {
    q: "How long does setup take?",
    a: "Under 2 minutes. Connect your GitHub org, invite your team via email, and you're live. No code changes, no CI/CD modifications, no browser extensions needed.",
  },
  {
    q: "What happens if I exceed my developer seat limit?",
    a: "We'll notify you and give you a grace period to upgrade or remove seats. We never block access or lose data — your team keeps working while you sort it out.",
  },
  {
    q: "Do you offer annual billing?",
    a: "Yes. Annual plans save you 20% compared to monthly billing. Contact us for custom enterprise agreements with volume discounts for teams over 100 developers.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className="relative px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-white/20">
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
              className="rounded-xl border border-white/[0.04] bg-white/[0.02] transition-colors hover:border-white/[0.08]"
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between px-6 py-4 text-left"
              >
                <span className="text-sm font-medium text-white/80">{faq.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-white/20 transition-transform duration-200 ${
                    open === i ? "rotate-180" : ""
                  }`}
                />
              </button>
              <div
                className={`overflow-hidden transition-all duration-300 ${
                  open === i ? "max-h-48 pb-4" : "max-h-0"
                }`}
              >
                <p className="px-6 text-sm leading-relaxed text-white/35">
                  {faq.a}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
