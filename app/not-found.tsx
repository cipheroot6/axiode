import Link from "next/link"
import { Home, ArrowRight, Compass } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center p-6 text-center overflow-hidden bg-black select-none">
      {/* Outer space grid backdrop */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f1f1f12_1px,transparent_1px),linear-gradient(to_bottom,#1f1f1f12_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

      {/* Floating color ambient gradient */}
      <div className="absolute -top-40 h-[600px] w-[800px] bg-gradient-to-b from-primary/10 via-transparent to-transparent rounded-full blur-[120px] pointer-events-none" />

      <div className="relative max-w-md w-full space-y-6 z-10">
        {/* Glow compass icon */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-white/[0.08] bg-neutral-950/80 text-primary shadow-2xl relative">
          <div className="absolute inset-0 bg-primary/20 blur-xl rounded-2xl animate-pulse" />
          <Compass className="relative h-10 w-10 text-primary animate-spin-slow" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">
            404 Error
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Lost in the Code?
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-sm mx-auto">
            The page you are looking for doesn&apos;t exist or was moved to another directory. Let&apos;s get you back on track.
          </p>
        </div>

        {/* Navigation Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
          <Button
            asChild
            className="flex items-center justify-center gap-2 h-11 px-6 font-semibold bg-white text-black hover:bg-zinc-200 transition-all shadow-lg shadow-white/5 group"
          >
            <Link href="/dashboard">
              Go to Dashboard
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="flex items-center justify-center gap-2 h-11 px-6 font-semibold border-white/10 bg-white/[0.02] hover:bg-white/[0.08] hover:text-white transition-all"
          >
            <Link href="/">
              <Home className="h-4 w-4" />
              Return Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
