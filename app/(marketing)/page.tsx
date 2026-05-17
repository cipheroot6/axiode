import Link from "next/link"

const features = [
  {
    title: "Session Timer",
    description: "Track coding sessions manually or via IDE integration. Auto-detect projects, languages, and duration.",
    icon: "⏱️",
  },
  {
    title: "GitHub Sync",
    description: "Connect your GitHub account to automatically track pushes, pull requests, and code reviews.",
    icon: "🔗",
  },
  {
    title: "Team Analytics",
    description: "Aggregated dashboards showing productivity trends across your entire engineering org.",
    icon: "📊",
  },
  {
    title: "Team Workspace",
    description: "Collaborate with your team. Compare metrics, set goals, and improve together.",
    icon: "👥",
  },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-black">
      {/* Navigation */}
      <header className="fixed top-0 z-50 w-full border-b border-white/[0.06] bg-black/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <span className="text-lg font-bold tracking-tight text-white">DevPulse</span>
          <nav className="flex items-center gap-6">
            <Link
              href="/pricing"
              className="text-sm text-muted-foreground transition-colors hover:text-white"
            >
              Pricing
            </Link>
            <Link
              href="/login"
              className="text-sm text-muted-foreground transition-colors hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-8 items-center rounded-lg bg-white px-4 text-xs font-semibold text-black transition-all hover:bg-white/90"
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white/[0.06] via-transparent to-transparent" />
        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <div className="mb-6 inline-flex h-7 items-center rounded-full border border-white/[0.08] bg-white/[0.03] px-4 text-xs text-muted-foreground">
            Developer productivity tracking
          </div>
          <h1 className="text-5xl font-extrabold leading-tight tracking-tight text-white sm:text-6xl lg:text-7xl">
            Measure what you
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-white/80 to-white/40">actually build</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            DevPulse automatically tracks your coding activity across projects, languages, and tools.
            Understand your productivity patterns and ship better software.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center rounded-xl bg-white px-8 text-sm font-bold text-black shadow-[0_0_30px_rgba(255,255,255,0.15)] transition-all hover:shadow-[0_0_40px_rgba(255,255,255,0.25)] hover:bg-white/90"
            >
              Start free trial
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center rounded-xl border border-white/[0.08] bg-white/[0.03] px-8 text-sm font-semibold text-white transition-all hover:bg-white/[0.08]"
            >
              Sign in
            </Link>
          </div>
        </div>

        {/* Decorative grid */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_110%)]" />
      </section>

      {/* Features */}
      <section className="relative border-t border-white/[0.06] px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mb-16 text-center">
            <h2 className="text-3xl font-bold text-white sm:text-4xl">
              Everything you need to track productivity
            </h2>
            <p className="mt-4 text-muted-foreground">
              From individual insights to team-wide analytics.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 transition-all hover:border-white/[0.12] hover:bg-white/[0.04]"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-white/[0.06] text-xl">
                  {feature.icon}
                </div>
                <h3 className="mb-2 font-semibold text-white">{feature.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative border-t border-white/[0.06] px-6 py-24">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to understand your engineering velocity?
          </h2>
          <p className="mt-4 text-muted-foreground">
            Start with a 7-day free trial. No credit card required.
          </p>
          <div className="mt-10">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center rounded-xl bg-white px-8 text-sm font-bold text-black shadow-[0_0_30px_rgba(255,255,255,0.15)] transition-all hover:shadow-[0_0_40px_rgba(255,255,255,0.25)] hover:bg-white/90"
            >
              Get started free
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] px-6 py-12">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 md:flex-row">
          <span className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} DevPulse. All rights reserved.
          </span>
          <div className="flex items-center gap-6">
            <Link href="/pricing" className="text-sm text-muted-foreground transition-colors hover:text-white">
              Pricing
            </Link>
            <Link href="/login" className="text-sm text-muted-foreground transition-colors hover:text-white">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
