export default function DashboardLoading() {
  return (
    <div className="space-y-8 animate-pulse p-1 sm:p-2">
      {/* Header Loading Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-48 rounded-xl bg-white/[0.05]" />
          <div className="h-4 w-64 rounded-lg bg-white/[0.03]" />
        </div>
        <div className="h-10 w-32 rounded-xl bg-white/[0.05]" />
      </div>

      {/* Metrics Grid Skeleton (4 cards) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-white/[0.04] bg-neutral-950/40 p-6 space-y-3 relative overflow-hidden"
          >
            <div className="flex justify-between items-center">
              <div className="h-3 w-24 rounded bg-white/[0.04]" />
              <div className="h-4 w-4 rounded-full bg-white/[0.04]" />
            </div>
            <div className="h-8 w-20 rounded-lg bg-white/[0.06]" />
            <div className="h-3 w-32 rounded bg-white/[0.03]" />
          </div>
        ))}
      </div>

      {/* Primary Analytics & Recent Activity Sections */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Large Analytics Chart Simulator */}
        <div className="lg:col-span-2 rounded-xl border border-white/[0.04] bg-neutral-950/40 p-6 space-y-6">
          <div className="flex justify-between items-center">
            <div className="space-y-1.5">
              <div className="h-4 w-36 rounded bg-white/[0.05]" />
              <div className="h-3 w-48 rounded bg-white/[0.03]" />
            </div>
            <div className="h-8 w-24 rounded-lg bg-white/[0.04]" />
          </div>
          {/* Simulated chart bars */}
          <div className="h-64 flex items-end gap-3 pt-4 border-b border-white/[0.02]">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-lg bg-gradient-to-t from-white/[0.01] to-white/[0.03]"
                style={{
                  height: `${[40, 75, 55, 90, 60, 30, 80, 45, 95, 70, 50, 85][i]}%`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Recent Session Logs Simulator */}
        <div className="rounded-xl border border-white/[0.04] bg-neutral-950/40 p-6 space-y-6">
          <div className="space-y-1.5">
            <div className="h-4 w-28 rounded bg-white/[0.05]" />
            <div className="h-3 w-40 rounded bg-white/[0.03]" />
          </div>
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex gap-4 items-start border-b border-white/[0.02] pb-4 last:border-0 last:pb-0">
                <div className="h-8 w-8 rounded-full bg-white/[0.04] shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="flex justify-between items-center">
                    <div className="h-3 w-20 rounded bg-white/[0.05]" />
                    <div className="h-3 w-10 rounded bg-white/[0.03]" />
                  </div>
                  <div className="h-3.5 w-full rounded bg-white/[0.03]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
