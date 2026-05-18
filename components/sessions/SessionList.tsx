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

interface SessionListSession {
  id: string
  project: string | null
  language: string | null
  durationSeconds: number
  startedAt: Date
}

interface SessionListProps {
  sessions: SessionListSession[]
}

export function SessionList({ sessions }: SessionListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Sessions</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {sessions.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            No sessions yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Language</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((session) => (
                <TableRow key={session.id}>
                  <TableCell className="font-medium">
                    {session.project ?? "—"}
                  </TableCell>
                  <TableCell>
                    {session.language ? (
                      <Badge variant="secondary">{session.language}</Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDuration(session.durationSeconds)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(session.startedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
