"use client"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Info } from "lucide-react"

interface SessionDetailPopoverProps {
  session: {
    category?: string | null
    aiLineChanges?: number | null
    humanLineChanges?: number | null
    agent?: string | null
    plugin?: string | null
    entityType?: string | null
    lineNo?: number | null
    cursorPos?: number | null
    linesInFile?: number | null
    isWrite?: boolean | null
  }
}

function formatLineChanges(value: number): string {
  if (value > 0) return `+${value}`
  if (value < 0) return `-${Math.abs(value)}`
  return "0"
}

export function SessionDetailPopover({ session }: SessionDetailPopoverProps) {
  const hasAnyDetail =
    session.category != null ||
    session.aiLineChanges != null ||
    session.humanLineChanges != null ||
    session.agent != null ||
    session.plugin != null ||
    session.entityType != null ||
    session.lineNo != null ||
    session.cursorPos != null ||
    session.linesInFile != null ||
    session.isWrite === true

  if (!hasAnyDetail) return null

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          className="size-6 text-muted-foreground/50 hover:text-white/80 hover:bg-white/[0.06]"
        >
          <Info className="size-3.5" />
          <span className="sr-only">Session details</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent side="left" align="start" className="w-56 p-2.5">
        <div className="space-y-1 text-xs">
          {session.aiLineChanges != null && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">AI Lines</span>
              <span className="text-blue-400/90 font-mono font-medium tabular-nums">
                {formatLineChanges(session.aiLineChanges)}
              </span>
            </div>
          )}
          {session.humanLineChanges != null && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Human Lines</span>
              <span className="text-emerald-400/90 font-mono font-medium tabular-nums">
                {formatLineChanges(session.humanLineChanges)}
              </span>
            </div>
          )}
          {session.category && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Category</span>
              <span className="text-white/80 capitalize">{session.category}</span>
            </div>
          )}
          {session.agent && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Agent</span>
              <span className="text-white/80 truncate max-w-[120px]" title={session.agent}>
                {session.agent}
              </span>
            </div>
          )}
          {session.plugin && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Editor</span>
              <span className="text-white/80 truncate max-w-[120px]" title={session.plugin}>
                {session.plugin}
              </span>
            </div>
          )}
          {session.entityType && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Entity</span>
              <span className="text-white/80 capitalize">{session.entityType}</span>
            </div>
          )}
          {session.linesInFile != null && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">File Size</span>
              <span className="text-white/80 font-mono tabular-nums">{session.linesInFile} lines</span>
            </div>
          )}
          {session.lineNo != null && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Position</span>
              <span className="text-white/80 font-mono tabular-nums">
                Line {session.lineNo}
                {session.cursorPos != null && `, Col ${session.cursorPos}`}
              </span>
            </div>
          )}
          {session.isWrite === true && (
            <div className="pt-1 border-t border-white/[0.06] mt-1">
              <span className="text-amber-400/70 text-[10px] font-medium tracking-wide">
                Write event
              </span>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
