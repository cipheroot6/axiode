import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

const plans = [
  {
    name: "Basic",
    price: 149,
    devs: "Up to 10 active devs",
    history: "30-day history",
    popular: false,
    features: [
      "IDE-native time capture",
      "Auto project mapping",
      "Real-time dashboard",
      "Invoice-ready exports",
      "30-day activity history",
    ],
  },
  {
    name: "Growth",
    price: 299,
    devs: "Up to 25 active devs",
    history: "90-day history",
    popular: true,
    features: [
      "Everything in Basic",
      "Team-wide analytics",
      "Client-level reporting",
      "Priority support",
      "90-day activity history",
    ],
  },
  {
    name: "Scale",
    price: 499,
    devs: "Up to 50 active devs",
    history: "365-day history",
    popular: false,
    features: [
      "Everything in Growth",
      "365-day activity history",
      "Advanced audit trail",
      "Custom export formats",
      "Dedicated onboarding",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    devs: ">50 devs",
    history: "Unlimited history",
    popular: false,
    features: [
      "Everything in Scale",
      "Unlimited developers",
      "Unlimited history",
      "SSO / SAML",
      "SLA + priority support",
    ],
  },
];

export function PricingPreview() {
  return (
    <section
      id="pricing"
      className="relative overflow-hidden border-t border-white/[0.04] px-6 py-24"
    >
      <div className="pointer-events-none absolute left-1/2 top-0 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      <div className="mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/20">
            Pricing
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Simple, transparent pricing
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/40">
            Start with a 7-day free trial. No credit card required.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-xl border p-6 transition-all ${
                plan.popular
                  ? "border-white/[0.16] bg-white/[0.04] shadow-[0_0_60px_rgba(255,255,255,0.04)]"
                  : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.1]"
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-0.5 text-[10px] font-bold text-black">
                  Most popular
                </div>
              )}

              <div className="mb-6">
                <h3 className="text-sm font-semibold text-white">
                  {plan.name}
                </h3>
                <div className="mt-3 flex items-baseline gap-1">
                  {typeof plan.price === "number" ? (
                    <>
                      <span className="text-3xl font-extrabold text-white">
                        ${plan.price}
                      </span>
                      <span className="text-sm text-white/30">/mo</span>
                    </>
                  ) : (
                    <span className="text-3xl font-extrabold text-white">
                      {plan.price}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-white/30">{plan.devs}</p>
              </div>

              <ul className="mb-8 flex-1 space-y-2.5">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/40" />
                    <span className="text-xs text-white/40">{f}</span>
                  </li>
                ))}
              </ul>

              <Link
                href="/signup"
                prefetch={false}
                className={`flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                  plan.popular
                    ? "bg-white text-black hover:bg-white/90"
                    : "border border-white/[0.08] text-white/70 hover:border-white/[0.16] hover:text-white"
                }`}
              >
                {plan.name === "Enterprise" ? "Contact sales" : "Start free trial"}
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col items-center justify-center gap-2 text-sm text-white/25 sm:flex-row">
          <span>Need a full feature comparison?</span>
          <Link
            href="/pricing"
            prefetch={false}
            className="inline-flex items-center gap-1 text-white/40 transition hover:text-white"
          >
            View pricing page
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
