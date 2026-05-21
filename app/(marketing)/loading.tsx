export default function MarketingLoading() {
  return (
    <div className="min-h-screen bg-black">
      <div className="mx-auto max-w-7xl animate-pulse px-6 pt-4 pb-24">
        <div className="flex items-center justify-between py-4">
          <div className="h-6 w-24 rounded-lg bg-white/[0.05]" />
          <div className="flex items-center gap-6">
            <div className="hidden h-4 w-16 rounded bg-white/[0.04] sm:block" />
            <div className="hidden h-4 w-16 rounded bg-white/[0.04] sm:block" />
            <div className="h-9 w-24 rounded-xl bg-white/[0.05]" />
          </div>
        </div>

        <div className="mt-24 flex flex-col items-center gap-6 text-center">
          <div className="h-14 w-[280px] rounded-xl bg-white/[0.05] sm:w-[400px] lg:w-[560px]" />
          <div className="h-4 w-[200px] rounded-lg bg-white/[0.03] sm:w-[300px]" />
          <div className="mt-2 h-12 w-40 rounded-xl bg-white/[0.05]" />
        </div>

        <div className="mt-32 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-white/[0.04] bg-neutral-950/40 p-6 space-y-4"
            >
              <div className="h-5 w-5 rounded-full bg-white/[0.04]" />
              <div className="h-4 w-3/4 rounded bg-white/[0.05]" />
              <div className="h-3 w-full rounded bg-white/[0.03]" />
              <div className="h-3 w-2/3 rounded bg-white/[0.03]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
