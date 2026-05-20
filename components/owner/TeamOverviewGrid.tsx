"use client"

import { useEffect, useState } from "react"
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
import { removeMember } from "@/actions/workspace"
import { Trash2, ShieldAlert, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "sonner"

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

type ConfirmAction = {
  type: "transfer" | "remove"
  memberId: string
  memberName: string
  newRole?: string
} | null

function getInitials(name: string | null): string {
  if (!name) return "?"
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function RoleSelect({
  member,
  workspaceId,
  viewerRole,
  onOpenConfirm,
  onRoleUpdate,
}: {
  member: TeamMember
  workspaceId: string
  viewerRole: string
  onOpenConfirm: (action: ConfirmAction) => void
  onRoleUpdate: (userId: string, newRole: string) => Promise<void>
}) {
  const [val, setVal] = useState(member.role)

  useEffect(() => {
    setVal(member.role)
  }, [member.role])

  if (member.role === "primary_owner") {
    return (
      <Badge variant="default" className="text-[10px] h-5 bg-primary text-primary-foreground font-semibold uppercase tracking-wider">
        primary owner
      </Badge>
    )
  }

  return (
    <select
      value={val}
      onChange={async (e) => {
        const nextRole = e.target.value as "co_owner" | "developer" | "primary_owner"
        if (nextRole === "primary_owner") {
          onOpenConfirm({
            type: "transfer",
            memberId: member.userId,
            memberName: member.name ?? "this user",
            newRole: "primary_owner",
          })
        } else {
          setVal(nextRole)
          await onRoleUpdate(member.userId, nextRole)
        }
      }}
      className="rounded-lg border border-white/[0.08] bg-neutral-900 px-2 py-1 text-xs font-medium text-white focus:outline-none focus:ring-1 focus:ring-primary/50 cursor-pointer [&>option]:bg-neutral-900 [&>option]:text-white"
    >
      <option value="co_owner" className="bg-neutral-900 text-white">
        co-owner
      </option>
      <option value="developer" className="bg-neutral-900 text-white">
        developer
      </option>
      {viewerRole === "primary_owner" && (
        <option value="primary_owner" className="bg-neutral-900 text-red-400 font-semibold">
          transfer ownership
        </option>
      )}
    </select>
  )
}

export function TeamOverviewGrid({
  members,
  workspaceId,
  viewerRole,
}: {
  members: TeamMember[]
  workspaceId: string
  viewerRole: string
}) {
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [localMembers, setLocalMembers] = useState<TeamMember[]>(members)

  useEffect(() => {
    setLocalMembers(members)
  }, [members])

  async function handleDirectRoleUpdate(userId: string, newRole: string) {
    const formData = new FormData()
    formData.append("workspaceId", workspaceId)
    formData.append("userId", userId)
    formData.append("role", newRole)

    try {
      const res = await updateMemberRole(formData)
      if (res && !res.success) {
        toast.error(res.error)
        // Reset list back to original prop
        setLocalMembers([...members])
      } else {
        toast.success("Role updated successfully.")
      }
    } catch {
      toast.error("Failed to update role.")
      setLocalMembers([...members])
    }
  }

  async function handleConfirmAction() {
    if (!confirmAction) return
    setActionLoading(true)

    try {
      if (confirmAction.type === "transfer") {
        const formData = new FormData()
        formData.append("workspaceId", workspaceId)
        formData.append("userId", confirmAction.memberId)
        formData.append("role", "primary_owner")

        const res = await updateMemberRole(formData)
        if (res && !res.success) {
          toast.error(res.error)
        } else {
          toast.success("Workspace ownership transferred successfully.")
        }
      } else if (confirmAction.type === "remove") {
        const res = await removeMember(workspaceId, confirmAction.memberId)
        if (res && !res.success) {
          toast.error(res.error)
        } else {
          toast.success("Member removed successfully.")
        }
      }
    } catch {
      toast.error("An unexpected error occurred.")
    } finally {
      setActionLoading(false)
      setConfirmAction(null)
    }
  }

  return (
    <div className="rounded-xl border border-white/[0.06] overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Member</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Top Language</TableHead>
            <TableHead className="text-right">Hours</TableHead>
            <TableHead className="w-12"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {localMembers.map((member) => {
            const canRemove =
              viewerRole === "primary_owner" ||
              (viewerRole === "co_owner" && member.role === "developer")

            return (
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
                  <RoleSelect
                    member={member}
                    workspaceId={workspaceId}
                    viewerRole={viewerRole}
                    onOpenConfirm={setConfirmAction}
                    onRoleUpdate={handleDirectRoleUpdate}
                  />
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
                <TableCell className="text-right font-medium tabular-nums">
                  {formatDuration(member.totalSeconds)}
                </TableCell>
                <TableCell>
                  {canRemove && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setConfirmAction({
                          type: "remove",
                          memberId: member.userId,
                          memberName: member.name ?? "this member",
                        })
                      }
                      className="h-8 w-8 text-muted-foreground/60 hover:text-red-400 hover:bg-red-500/10 transition-all duration-300 rounded-lg flex items-center justify-center"
                      title="Remove from Workspace"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
          {localMembers.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={6}
                className="text-center text-muted-foreground py-8"
              >
                No team members found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open && !actionLoading) setConfirmAction(null)
        }}
      >
        <DialogContent className="border border-white/10 bg-neutral-950 p-6 rounded-2xl max-w-sm">
          <DialogHeader className="space-y-3">
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2">
              {confirmAction?.type === "transfer" ? (
                <>
                  <ShieldAlert className="h-5 w-5 text-amber-500 animate-pulse animate-in duration-75" />
                  Transfer Ownership?
                </>
              ) : (
                <>
                  <Trash2 className="h-5 w-5 text-red-500 animate-bounce" />
                  Remove Team Member?
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground/85 leading-relaxed">
              {confirmAction?.type === "transfer" ? (
                <>
                  Are you sure you want to transfer primary ownership to{" "}
                  <strong className="text-white font-semibold">
                    {confirmAction?.memberName}
                  </strong>
                  ? This action will demote you to a co-owner immediately.
                </>
              ) : (
                <>
                  Are you sure you want to remove{" "}
                  <strong className="text-white font-semibold">
                    {confirmAction?.memberName}
                  </strong>
                  ? Their workspace access and permissions will be terminated immediately.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-row justify-end gap-3 mt-6 pt-4 border-t border-white/[0.06] -mx-6 -mb-6 px-6 bg-white/[0.01]">
            <Button
              variant="outline"
              disabled={actionLoading}
              onClick={() => setConfirmAction(null)}
              className="h-10 px-4 border-white/10 bg-white/[0.02] hover:bg-white/[0.08]"
            >
              Cancel
            </Button>
            <Button
              variant={confirmAction?.type === "transfer" ? "default" : "destructive"}
              disabled={actionLoading}
              onClick={handleConfirmAction}
              className={`h-10 px-4 font-semibold flex items-center justify-center gap-1.5 ${
                confirmAction?.type === "transfer"
                  ? "bg-primary text-primary-foreground hover:bg-primary/95"
                  : "bg-red-600 hover:bg-red-700 text-white border-none"
              }`}
            >
              {actionLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : confirmAction?.type === "transfer" ? (
                "Transfer"
              ) : (
                "Remove"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
