"use client"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Trash2, UserPlus, Mail } from "lucide-react"

interface TeamMember {
  id: string
  userId: string
  role: string
  createdAt: Date
  joinedAt: string
  user: { name: string | null; email: string; image: string | null }
}

interface TeamMembersProps {
  members: TeamMember[]
  currentUserId: string
  isOwner: boolean
  handleRemove: (formData: FormData) => Promise<void>
  workspaceId?: string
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

export function TeamMembers({
  members,
  currentUserId,
  isOwner,
  handleRemove,
  workspaceId,
}: TeamMembersProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Current Members ({members.length})</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Joined</TableHead>
              {isOwner && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={isOwner ? 5 : 4}
                  className="text-center text-muted-foreground py-8"
                >
                  No members yet.
                </TableCell>
              </TableRow>
            ) : (
              members.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback>
                          {getInitials(member.user?.name ?? null)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">
                        {member.user?.name ?? "Unnamed"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {member.user?.email}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={member.role === "primary_owner" || member.role === "co_owner" ? "default" : "secondary"}
                    >
                      {member.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {member.joinedAt}
                  </TableCell>
                  {isOwner && (
                    <TableCell className="text-right">
                      {member.role !== "primary_owner" && member.role !== "co_owner" && member.userId !== currentUserId && (
                        <form action={handleRemove}>
                          {workspaceId && <input type="hidden" name="workspaceId" value={workspaceId} />}
                          <input type="hidden" name="userId" value={member.userId} />
                          <Button
                            type="submit"
                            variant="destructive"
                            size="xs"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </form>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

interface InviteMemberFormProps {
  handleInvite: (formData: FormData) => Promise<void>
  workspaceId?: string
}

export function InviteMemberForm({ handleInvite, workspaceId }: InviteMemberFormProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Invite Member</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={handleInvite} className="flex items-end gap-4">
          {workspaceId && <input type="hidden" name="workspaceId" value={workspaceId} />}
          <div className="flex-1 space-y-1.5">
            <Label
              htmlFor="email"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
            >
              Email Address
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="colleague@company.com"
                required
                className="h-9 pl-10"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="role"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
            >
              Role
            </Label>
            <Select name="role" defaultValue="developer">
              <SelectTrigger className="h-9 w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="co_owner">Co-owner</SelectItem>
                <SelectItem value="developer">Developer</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="h-9">
            <UserPlus className="h-4 w-4" />
            Invite
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
