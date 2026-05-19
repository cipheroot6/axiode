"use client"

import { useState } from "react"
import { RefreshCw, Home, ChevronRight, ShieldAlert } from "lucide-react"
import { Button } from "@/components/ui/button"

interface ErrorViewProps {
  error: Error & { digest?: string }
  reset?: () => void
}

export function ErrorView({ error, reset }: ErrorViewProps) {
  const [showDetails, setShowDetails] = useState(false)

  return (
    <div className="flex min-h-[85vh] flex-col items-center justify-center p-6 text-center animate-in fade-in duration-500">
      <div className="relative max-w-lg w-full border border-white/[0.06] bg-neutral-950/60 backdrop-blur-2xl rounded-2xl p-8 sm:p-10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.8)] overflow-hidden">
        {/* Subtle top ambient glow */}
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-primary/10 via-transparent to-transparent pointer-events-none" />

        {/* Warning Icon Badge */}
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 border border-primary/20 text-primary mb-6 animate-pulse">
          <ShieldAlert className="h-8 w-8 text-primary" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-3">
          Something went wrong
        </h1>
        <p className="text-sm sm:text-base text-zinc-400 mb-8 leading-relaxed max-w-md mx-auto">
          An unexpected error occurred while processing this request. Our systems have been notified, and we are working to resolve it.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-8">
          {reset && (
            <Button
              onClick={reset}
              className="flex items-center justify-center gap-2 h-11 px-6 font-semibold bg-white text-black hover:bg-zinc-200 transition-colors shadow-lg shadow-white/5"
            >
              <RefreshCw className="h-4 w-4" />
              Try Again
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => (window.location.href = "/dashboard")}
            className="flex items-center justify-center gap-2 h-11 px-6 font-semibold border-white/10 bg-white/[0.02] hover:bg-white/[0.08] hover:text-white transition-colors"
          >
            <Home className="h-4 w-4" />
            Back to Safety
          </Button>
        </div>

        {/* Collapsible Diagnostic Info */}
        <div className="border-t border-white/[0.06] pt-6 text-left">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-zinc-500 hover:text-zinc-300 font-semibold focus:outline-none transition-colors"
          >
            <ChevronRight
              className={`h-3 w-3 transform transition-transform duration-300 ${
                showDetails ? "rotate-90 text-primary" : ""
              }`}
            />
            Diagnostic Details
          </button>

          {showDetails && (
            <div className="mt-4 rounded-xl border border-white/[0.06] bg-neutral-900/50 p-4 text-xs font-mono text-zinc-400 space-y-2 select-all overflow-x-auto animate-in slide-in-from-top-2 duration-300">
              <div>
                <span className="text-zinc-600 font-bold mr-2">Digest:</span>
                <span className="text-white/90">{error.digest || "N/A"}</span>
              </div>
              <div>
                <span className="text-zinc-600 font-bold mr-2">Message:</span>
                <span className="text-white/90">An unexpected system error occurred.</span>
              </div>
              <div className="text-[10px] text-zinc-600 border-t border-white/[0.04] pt-2">
                This code refers to a unique Sentry event report. Please share this digest when contacting support.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
