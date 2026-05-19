"use client"

import { useRef } from "react"
import Link from "next/link"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDuration } from "@/lib/utils"
import { updateMemberRole } from "@/actions/team"

type TeamMember = {
  userId: string
  role: "primary_owner" | "co_owner" | "developer"
  name: string | null
  image: string | null
  email: string | null
  joinedAt: Date
  totalSeconds: number
  sessionCount: number
  topLanguage: string | null
  isActive: boolean
}

function getInitials(name: string | null): string {
  if (!name) return "?"
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function RoleCell({ member, workspaceId }: { member: TeamMember; workspaceId: string }) {
  const formRef = useRef<HTMLFormElement>(null)

  if (member.role === "primary_owner") {
    return (
      <Badge variant="default" className="text-[10px] h-5">
        primary owner
      </Badge>
    )
  }

  return (
    <form
      ref={formRef}
      action={async (formData) => {
        const res = await updateMemberRole(formData)
        if (res && !res.success) {
          const { toast } = await import("sonner")
          toast.error(res.error)
        } else {
          const { toast } = await import("sonner")
          toast.success("Role updated successfully.")
        }
      }}
      onChange={() => formRef.current?.requestSubmit()}
      className="flex items-center"
    >
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="userId" value={member.userId} />
      <select
        name="role"
        defaultValue={member.role}
        className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
      >
        <option value="co_owner">co-owner</option>
        <option value="developer">developer</option>
      </select>
    </form>
  )
}

export function TeamOverviewGrid({
  members,
  workspaceId,
}: {
  members: TeamMember[]
  workspaceId: string
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Member</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="text-right">Hours</TableHead>
            <TableHead>Top Language</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.userId}>
              <TableCell>
                <Link
                  href={`/team/${member.userId}`}
                  className="flex items-center gap-3"
                >
                  <Avatar className="size-8">
                    {member.image && (
                      <AvatarImage src={member.image} alt={member.name ?? ""} />
                    )}
                    <AvatarFallback className="text-xs">
                      {getInitials(member.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium truncate max-w-[160px]">
                    {member.name ?? "Unnamed"}
                  </span>
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {member.email ?? "—"}
              </TableCell>
              <TableCell>
                <RoleCell member={member} workspaceId={workspaceId} />
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatDuration(member.totalSeconds)}
              </TableCell>
              <TableCell>
                {member.topLanguage ? (
                  <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-xs font-medium">
                    {member.topLanguage}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </TableCell>
            </TableRow>
          ))}
          {members.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={5}
                className="text-center text-muted-foreground py-8"
              >
                No team members found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
