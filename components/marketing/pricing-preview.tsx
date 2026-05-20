import Link from "next/link";
import { Check } from "lucide-react";

const plans = [
  {
    name: "Growth",
    price: 149,
    devs: "Up to 25 developers",
    history: "90-day history",
    popular: true,
    features: ["Session tracking", "GitHub integration", "Team analytics", "Priority support"],
  },
  {
    name: "Scale",
    price: 299,
    devs: "Up to 50 developers",
    history: "365-day history",
    popular: false,
    features: ["Everything in Growth", "365-day data retention", "Executive reports", "API access"],
  },
];

export function PricingPreview() {
  return (
    <section className="relative border-y border-white/[0.04] px-6 py-24">
      <div className="mx-auto max-w-4xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-white/20">
            Pricing
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Simple, transparent pricing
          </h2>
          <p className="mx-auto mt-4 max-w-md text-base text-white/35">
            Start with a 7-day free trial. No credit card required.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-xl border p-8 transition-all ${
                plan.popular
                  ? "border-white/[0.12] bg-white/[0.04] shadow-[0_0_60px_rgba(255,255,255,0.04)]"
                  : "border-white/[0.04] bg-white/[0.02] hover:border-white/[0.1]"
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-6 inline-flex h-6 items-center rounded-full bg-white px-3 text-xs font-bold text-black">
                  Most popular
                </div>
              )}

              <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-white">${plan.price}</span>
                <span className="text-sm text-white/30">/mo</span>
              </div>
              <p className="mt-2 text-sm text-white/30">{plan.devs} · {plan.history}</p>

              <ul className="mb-8 mt-6 flex-1 space-y-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-white/50">
                    <Check className="h-3.5 w-3.5 shrink-0 text-white/40" />
                    {f}
                  </li>
                ))}
              </ul>

              <Link
                href="/signup"
                className={`inline-flex h-10 items-center justify-center rounded-lg text-sm font-semibold transition-all ${
                  plan.popular
                    ? "bg-white text-black hover:bg-white/90"
                    : "border border-white/[0.08] text-white hover:bg-white/[0.06]"
                }`}
              >
                Get started
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/pricing"
            className="text-sm text-white/30 underline-offset-4 transition-colors hover:text-white hover:underline"
          >
            View all plans and compare features →
          </Link>
        </div>
      </div>
    </section>
  );
}
