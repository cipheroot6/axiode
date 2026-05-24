import {
  Cpu,
  GitBranch,
  BarChart3,
  FileText,
  Users,
  ShieldCheck,
} from "lucide-react";

const features = [
  {
    icon: Cpu,
    name: "IDE-native capture",
    description:
      "Tracks activity directly inside your developers' IDE. Zero context switching, zero interruptions, zero 23-minute focus penalties.",
  },
  {
    icon: GitBranch,
    name: "Auto project mapping",
    description:
      "Activity is automatically mapped to client repositories and project folders. No manual categorisation. No guessing after the fact.",
  },
  {
    icon: BarChart3,
    name: "Real-time dashboard",
    description:
      "Live view of billable hours across your entire team. Catch scope creep and budget overruns before they compress your margins.",
  },
  {
    icon: FileText,
    name: "Invoice-ready exports",
    description:
      "Millisecond-accurate, timestamped reports your clients cannot dispute. Eliminate the write-offs caused by unsupportable invoices.",
  },
  {
    icon: Users,
    name: "Team-wide visibility",
    description:
      "See utilisation rates per developer, per project, per client — in real time. No more end-of-sprint surprises.",
  },
  {
    icon: ShieldCheck,
    name: "Privacy by design",
    description:
      "Axiode captures activity metadata — time, project, file type — not code content. Your codebase stays entirely private.",
  },
];

export function Features() {
  return (
    <section
      id="features"
      className="relative overflow-hidden border-t border-white/[0.04] px-6 py-24"
    >
      <div className="pointer-events-none absolute left-1/2 top-0 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.015] blur-[120px]" />

      <div className="relative z-10 mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/20">
            Features
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Built for how agencies actually work
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/40">
            Every feature is designed around one goal — capturing every
            billable minute without touching your developers&apos; workflow.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.name}
                className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 transition-all hover:border-white/[0.1] hover:bg-white/[0.03]"
              >
                <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] transition group-hover:border-white/[0.14] group-hover:bg-white/[0.07]">
                  <Icon className="h-4 w-4 text-white/50 group-hover:text-white/80 transition" />
                </div>
                <h3 className="mb-2 text-sm font-semibold text-white">
                  {feature.name}
                </h3>
                <p className="text-sm leading-relaxed text-white/40">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
