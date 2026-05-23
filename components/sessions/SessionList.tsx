import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatDuration, formatDate } from "@/lib/utils"
import { SessionDetailPopover } from "@/components/sessions/SessionDetailPopover"

interface SessionListSession {
  id: string
  project: string | null
  language: string | null
  durationSeconds: number
  startedAt: Date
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

interface SessionListProps {
  sessions: SessionListSession[]
}

export function SessionList({ sessions }: SessionListProps) {
  return (
    <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
      <CardHeader className="p-6 pb-4">
        <CardTitle className="text-lg font-bold text-white">Recent Sessions</CardTitle>
        <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
          Detailed ledger of your latest tracked activities and work sessions.
        </p>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-0">
        {/* Desktop structured table view */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-white/[0.04]">
                <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold">Project</TableHead>
                <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold">Category</TableHead>
                <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold">Duration</TableHead>
                <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold">Date</TableHead>
                <TableHead className="text-muted-foreground/50 uppercase tracking-widest text-[10px] font-bold w-10">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-center text-muted-foreground/60 py-8"
                  >
                    No sessions yet
                  </TableCell>
                </TableRow>
              ) : (
                sessions.map((s) => (
                  <TableRow key={s.id} className="hover:bg-white/[0.01] border-white/[0.04] transition-colors">
                    <TableCell className="font-semibold text-white">
                      {s.project ?? "Untagged"}
                    </TableCell>
                    <TableCell>
                      {s.language ? (
                        <Badge variant="secondary" className="bg-white/[0.04] border-none text-white/80 hover:bg-white/[0.08] text-xs font-semibold px-2 py-0.5">
                          {s.language}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground/50 text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-white/80 font-medium">{formatDuration(s.durationSeconds)}</TableCell>
                    <TableCell className="text-muted-foreground/60 font-medium">
                      {formatDate(s.startedAt)}
                    </TableCell>
                    <TableCell>
                      <SessionDetailPopover session={s} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mobile responsive card list view */}
        <div className="space-y-3.5 md:hidden">
          {sessions.length === 0 ? (
            <div className="text-center text-muted-foreground/60 py-8 text-sm">
              No sessions yet
            </div>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-col gap-3 rounded-xl border border-white/[0.04] bg-[#0c0c0e] p-4 transition-all hover:border-white/[0.1] hover:bg-white/[0.01] active:scale-[0.98]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-white">
                    {s.project ?? "Untagged"}
                  </span>
                  <Badge variant="secondary" className="bg-white/[0.04] border-none text-white/80 text-xs px-2 py-0.5 font-semibold">
                    {s.language ?? "Unknown"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground/60 font-medium">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {formatDuration(s.durationSeconds)}
                  </span>
                  <span>{formatDate(s.startedAt)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}
