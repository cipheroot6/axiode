const stats = [
  { value: "1,200+", label: "Engineering teams" },
  { value: "2.4M", label: "Sessions tracked" },
  { value: "18,000+", label: "Developers" },
  { value: "99.98%", label: "Uptime SLA" },
];

export function SocialProof() {
  return (
    <section className="relative border-y border-white/[0.04] bg-white/[0.01]">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <p className="mb-10 text-center text-sm font-medium uppercase tracking-[0.2em] text-white/20">
          Trusted by engineering teams worldwide
        </p>

        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {stat.value}
              </div>
              <div className="mt-1.5 text-sm text-white/30">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
