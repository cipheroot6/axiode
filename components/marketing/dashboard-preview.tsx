export function DashboardPreview() {
  return (
    <section className="relative overflow-hidden px-6 py-24">
      {/* Background glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.02] blur-[100px]" />

      <div className="mx-auto max-w-5xl">
        <div className="mb-12 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-white/20">
            Dashboard
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Your team&apos;s pulse, at a glance
          </h2>
        </div>

        {/* Browser chrome frame */}
        <div className="animate-float relative rounded-xl border border-white/[0.06] bg-white/[0.02] shadow-[0_0_80px_rgba(255,255,255,0.03)]">
          {/* Browser bar */}
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
            <div className="flex gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
              <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
              <div className="h-2.5 w-2.5 rounded-full bg-white/10" />
            </div>
            <div className="ml-4 flex-1 rounded-md bg-white/[0.04] px-3 py-1 text-xs text-white/20">
              axiode.vercel.app/dashboard
            </div>
          </div>

          {/* Dashboard content mock */}
          <div className="p-6">
            {/* Top metrics row */}
            <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { label: "Sessions", value: "2,847", change: "+12.5%" },
                { label: "Active Devs", value: "34", change: "+3" },
                { label: "Avg Duration", value: "2h 14m", change: "-1m" },
                { label: "Commits", value: "1,203", change: "+8.1%" },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg border border-white/[0.04] bg-white/[0.02] p-4"
                >
                  <div className="text-xs text-white/30">{metric.label}</div>
                  <div className="mt-1 text-xl font-bold text-white">
                    {metric.value}
                  </div>
                  <div className="mt-0.5 text-xs text-emerald-400/70">
                    {metric.change}
                  </div>
                </div>
              ))}
            </div>

            {/* Chart area */}
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-white/[0.04] bg-white/[0.02] p-4 md:col-span-2">
                <div className="mb-3 text-xs text-white/30">
                  Coding Activity — Last 7 Days
                </div>
                {/* SVG chart */}
                <svg
                  viewBox="0 0 600 150"
                  className="w-full"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient
                      id="chartGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="white" stopOpacity="0.08" />
                      <stop
                        offset="100%"
                        stopColor="white"
                        stopOpacity="0.01"
                      />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0,120 C50,110 80,60 120,70 C160,80 180,40 240,35 C300,30 320,90 360,85 C400,80 440,50 480,45 C520,40 560,55 600,50 L600,150 L0,150 Z"
                    fill="url(#chartGrad)"
                  />
                  <path
                    d="M0,120 C50,110 80,60 120,70 C160,80 180,40 240,35 C300,30 320,90 360,85 C400,80 440,50 480,45 C520,40 560,55 600,50"
                    fill="none"
                    stroke="white"
                    strokeWidth="1.5"
                    strokeOpacity="0.3"
                  />
                </svg>
              </div>

              {/* Side stats */}
              <div className="rounded-lg border border-white/[0.04] bg-white/[0.02] p-4">
                <div className="mb-3 text-xs text-white/30">
                  Team Breakdown
                </div>
                <div className="space-y-3">
                  {[
                    { name: "Frontend", pct: 38 },
                    { name: "Backend", pct: 31 },
                    { name: "DevOps", pct: 18 },
                    { name: "Mobile", pct: 13 },
                  ].map((team) => (
                    <div key={team.name}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/50">{team.name}</span>
                        <span className="text-white/30">{team.pct}%</span>
                      </div>
                      <div className="mt-1 h-1 rounded-full bg-white/[0.04]">
                        <div
                          className="h-1 rounded-full bg-white/20"
                          style={{ width: `${team.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
