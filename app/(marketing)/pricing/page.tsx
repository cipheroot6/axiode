import Link from "next/link"
import Image from "next/image"
import logoIcon from "@/app/icon.png"

type PlanId = "basic" | "growth" | "scale" | "enterprise"

interface Plan {
  id: PlanId
  name: string
  price: number | string
  devs: string
  history: string
  popular?: boolean
  sso?: boolean
}

const plans: Plan[] = [
  {
    id: "basic",
    name: "Basic",
    price: 149,
    devs: "Up to 10 active devs",
    history: "30-day history",
  },
  {
    id: "growth",
    name: "Growth",
    price: 299,
    devs: "Up to 25 active devs",
    history: "90-day history",
    popular: true,
  },
  {
    id: "scale",
    name: "Scale",
    price: 499,
    devs: "Up to 50 active devs",
    history: "365-day history",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "Custom",
    devs: ">50 devs",
    history: "Unlimited history",
    sso: true,
  },
]

const features = [
  { name: "Session tracking", basic: true, growth: true, scale: true, enterprise: true },
  { name: "GitHub integration", basic: true, growth: true, scale: true, enterprise: true },
  { name: "Team analytics", basic: true, growth: true, scale: true, enterprise: true },
  { name: "Historical data", basic: "30 days", growth: "90 days", scale: "365 days", enterprise: "Unlimited" },
  { name: "Developer seats", basic: "10", growth: "25", scale: "50", enterprise: "Unlimited" },
  { name: "SSO / SAML", basic: false, growth: false, scale: false, enterprise: true },
  { name: "Priority support", basic: false, growth: true, scale: true, enterprise: true },
]

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-black">
      {/* Nav */}
      <header className="fixed top-0 z-50 w-full border-b border-white/[0.06] bg-black/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
            <Image
              src={logoIcon}
              alt="Axiode logo"
              width={28}
              height={28}
              className="rounded-md object-contain"
              priority
            />
            Axiode
          </Link>
          <nav className="flex items-center gap-6">
            <Link
              href="/login"
              prefetch={false}
              className="text-sm text-muted-foreground transition-colors hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              prefetch={false}
              className="inline-flex h-8 items-center rounded-lg bg-white px-4 text-xs font-semibold text-black transition-all hover:bg-white/90"
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      {/* Header */}
      <section className="pt-32 pb-16 px-6">
        <div className="mx-auto max-w-4xl text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            Simple, transparent pricing
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Start with a 7-day free trial. No credit card required.
          </p>
        </div>
      </section>

      {/* Plan cards */}
      <section className="px-6 pb-16">
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-xl border p-6 transition-all ${
                plan.popular
                  ? "border-white/[0.15] bg-white/[0.04] shadow-[0_0_40px_rgba(255,255,255,0.05)]"
                  : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12]"
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex h-6 items-center rounded-full bg-white px-3 text-xs font-bold text-black">
                  Most popular
                </div>
              )}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  {typeof plan.price === "number" ? (
                    <>
                      <span className="text-4xl font-extrabold text-white">${plan.price}</span>
                      <span className="text-sm text-muted-foreground">/mo</span>
                    </>
                  ) : (
                    <span className="text-4xl font-extrabold text-white">{plan.price}</span>
                  )}
                </div>
              </div>
              <ul className="mb-8 flex-1 space-y-3">
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <svg className="h-4 w-4 shrink-0 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {plan.devs}
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <svg className="h-4 w-4 shrink-0 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {plan.history}
                </li>
                {plan.sso && (
                  <li className="flex items-center gap-2 text-sm text-muted-foreground">
                    <svg className="h-4 w-4 shrink-0 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    SSO / SAML
                  </li>
                )}
              </ul>
              <Link
                href="/signup"
                prefetch={false}
                className={`inline-flex h-10 items-center justify-center rounded-lg text-sm font-semibold transition-all ${
                  plan.popular
                    ? "bg-white text-black hover:bg-white/90"
                    : "border border-white/[0.08] text-white hover:bg-white/[0.06]"
                }`}
              >
                {plan.id === "enterprise" ? "Contact sales" : "Get started"}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Feature comparison */}
      <section className="border-t border-white/[0.06] px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-10 text-center text-2xl font-bold text-white">
            Compare features
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="p-4 text-left font-medium text-muted-foreground">Feature</th>
                  {plans.map((plan) => (
                    <th key={plan.id} className="p-4 text-center font-semibold text-white">
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {features.map((feature) => (
                  <tr key={feature.name} className="border-b border-white/[0.04]">
                    <td className="p-4 text-muted-foreground">{feature.name}</td>
                    {(["basic", "growth", "scale", "enterprise"] as PlanId[]).map((tier) => {
                      const val = feature[tier]
                      return (
                        <td key={tier} className="p-4 text-center">
                          {typeof val === "boolean" ? (
                            val ? (
                              <svg className="mx-auto h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            ) : (
                              <span className="text-muted-foreground/40">&mdash;</span>
                            )
                          ) : (
                            <span className="text-muted-foreground">{val}</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-white/[0.06] px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl font-bold text-white">
            Start your 7-day free trial
          </h2>
          <p className="mt-3 text-muted-foreground">
            No credit card required. Cancel anytime.
          </p>
          <div className="mt-8">
            <Link
              href="/signup"
              prefetch={false}
              className="inline-flex h-11 items-center rounded-xl bg-white px-8 text-sm font-bold text-black transition-all hover:bg-white/90"
            >
              Get started free
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] px-6 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 md:flex-row">
          <span className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Axiode. All rights reserved.
          </span>
          <Link href="/" className="text-sm text-muted-foreground transition-colors hover:text-white">
            Home
          </Link>
        </div>
      </footer>
    </div>
  )
}
