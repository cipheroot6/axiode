import {
  Activity,
  GitBranch,
  Users,
  BarChart3,
  Clock,
  Shield,
} from "lucide-react";

const features = [
  {
    icon: Activity,
    title: "Real-Time Session Tracking",
    description:
      "Monitor active coding sessions across your entire team. See who's working, what they're building, and how long they've been at it.",
  },
  {
    icon: GitBranch,
    title: "GitHub Integration",
    description:
      "Automatic commit tracking, PR analytics, and code review metrics pulled directly from your repositories.",
  },
  {
    icon: Users,
    title: "Team Analytics",
    description:
      "Compare developer output across teams and projects. Identify bottlenecks before they become blockers.",
  },
  {
    icon: BarChart3,
    title: "Executive Reports",
    description:
      "Generate PDF reports for clients and stakeholders. Beautiful charts that tell the story of your team's productivity.",
  },
  {
    icon: Clock,
    title: "Deep Work Insights",
    description:
      "Measure uninterrupted focus time vs. context-switching. Help your team protect their most productive hours.",
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    description:
      "SOC 2 compliant with SSO/SAML support, role-based access, and audit logs. Your data stays yours.",
  },
];

export function Features() {
  return (
    <section id="features" className="relative px-6 py-24">
      <div className="mx-auto max-w-6xl">
        {/* Section header */}
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-white/20">
            Features
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Everything you need to lead
            <br className="hidden sm:block" />
            an engineering team
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/35">
            DevPulse replaces scattered spreadsheets and status meetings with a
            single source of truth for developer productivity.
          </p>
        </div>

        {/* Feature grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group relative rounded-xl border border-white/[0.04] bg-white/[0.02] p-6 transition-all duration-300 hover:border-white/[0.1] hover:bg-white/[0.04]"
            >
              {/* Hover glow */}
              <div className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[radial-gradient(300px_at_50%_0%,rgba(255,255,255,0.03),transparent)]" />

              <div className="relative">
                <div className="mb-4 inline-flex rounded-lg border border-white/[0.06] bg-white/[0.03] p-2.5">
                  <feature.icon className="h-5 w-5 text-white/60" />
                </div>
                <h3 className="mb-2 text-base font-semibold text-white">
                  {feature.title}
                </h3>
                <p className="text-sm leading-relaxed text-white/35">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
