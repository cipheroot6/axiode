import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Brain } from "lucide-react"

interface AICodingCardProps {
  aiRatio: number
  humanRatio: number
  topAgent: string | null
  writeRatio: number
}

export function AICodingCard({
  aiRatio,
  humanRatio,
  topAgent,
  writeRatio,
}: AICodingCardProps) {
  const hasData = aiRatio > 0 || humanRatio > 0

  return (
    <Card className="relative overflow-hidden border border-white/[0.04] bg-[#0a0a0b] hover:border-white/[0.12] hover:shadow-[0_0_24px_rgba(168,85,247,0.04)] transition-all duration-300 transform hover:-translate-y-[2px] group">
      {/* Purple Glow Border Top */}
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-purple-500/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      <CardHeader className="flex flex-row items-center justify-between pb-2 px-6 pt-6">
        <CardTitle className="text-[11px] font-extrabold tracking-widest text-muted-foreground/60 uppercase">
          AI Coding
        </CardTitle>
        <div className="bg-purple-500/10 p-2 rounded-xl border border-purple-500/20 group-hover:bg-purple-500/20 transition-all duration-300">
          <Brain className="size-4.5 text-purple-500" />
        </div>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-2 space-y-3">
        {/* Ratio Bar */}
        {hasData ? (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span className="text-white/90">AI-generated</span>
                <span className="text-purple-400">{aiRatio}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                  style={{ width: `${aiRatio}%` }}
                />
              </div>
              <p className="text-[11px] text-muted-foreground/50 font-medium">
                {humanRatio}% human-written
              </p>
            </div>

            {/* Agent & Write Ratio */}
            <div className="space-y-1 pt-0.5">
              <p className="text-[11px] text-muted-foreground/50 font-medium truncate">
                Agent:{" "}
                <span className="text-white/80">{topAgent ?? "No AI detected"}</span>
              </p>
              <p className="text-[11px] text-muted-foreground/50 font-medium">
                Writes:{" "}
                <span className="text-white/80">{writeRatio}%</span>{" "}
                <span className="text-muted-foreground/40">active</span>
              </p>
            </div>
          </>
        ) : (
          <div className="pt-1">
            <p className="text-[11px] text-muted-foreground/50 font-medium">
              No AI coding data yet
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
