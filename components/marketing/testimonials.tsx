const testimonials = [
  {
    quote:
      "DevPulse completely changed how we bill clients. We went from 'trust us' to 'here's the data' — and our retention rate jumped 40%.",
    name: "Marcus Chen",
    role: "CEO",
    company: "Apex Digital Agency",
    initials: "MC",
  },
  {
    quote:
      "I used to spend Friday afternoons chasing status updates. Now I open DevPulse and have a complete picture in 30 seconds.",
    name: "Sarah Okonkwo",
    role: "VP Engineering",
    company: "Northwind Labs",
    initials: "SO",
  },
  {
    quote:
      "We scaled from 8 to 45 developers in 6 months. DevPulse is the only reason I didn't lose my mind. The reports alone are worth 10x the price.",
    name: "James Rivera",
    role: "Founder",
    company: "Studio Forge",
    initials: "JR",
  },
];

export function Testimonials() {
  return (
    <section className="relative px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-white/20">
            Testimonials
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Loved by agency leaders
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {testimonials.map((t) => (
            <div
              key={t.name}
              className="group relative rounded-xl border border-white/[0.04] bg-white/[0.02] p-6 transition-all duration-300 hover:border-white/[0.1] hover:bg-white/[0.04]"
            >
              <div className="mb-4 text-2xl font-serif text-white/10">&ldquo;</div>
              <blockquote className="mb-6 text-sm leading-relaxed text-white/50">
                {t.quote}
              </blockquote>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-xs font-bold text-white/60">
                  {t.initials}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{t.name}</div>
                  <div className="text-xs text-white/30">
                    {t.role}, {t.company}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
