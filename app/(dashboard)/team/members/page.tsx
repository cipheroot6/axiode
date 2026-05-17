import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaceInvites, workspaces } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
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
import { formatDate } from "@/lib/utils"

async function handleInvite(formData: FormData) {
  "use server"
  const session = await getSession()
  if (!session?.user?.id) return

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })
  if (!membership || membership.role !== "owner") return

  const email = (formData.get("email") as string)?.trim().toLowerCase()
  const role = formData.get("role") as "member" | "viewer"
  if (!email || !role) return

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, membership.workspaceId),
  })
  if (!workspace) return

  const existing = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.email, email),
  })
  if (existing) return

  const { randomBytes } = await import("crypto")
  const { addDays } = await import("date-fns")

  await db.insert(workspaceInvites).values({
    workspaceId: membership.workspaceId,
    email,
    token: randomBytes(16).toString("hex"),
    role,
    expiresAt: addDays(new Date(), 7),
  })

  revalidatePath("/team/members")
}

async function handleRemove(formData: FormData) {
  "use server"
  const session = await getSession()
  if (!session?.user?.id) return

  const targetUserId = formData.get("userId") as string
  if (!targetUserId) return

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, session.user.id),
  })
  if (!membership || membership.role !== "owner") return
  if (targetUserId === session.user.id) return

  await db
    .delete(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, membership.workspaceId),
        eq(workspaceMembers.userId, targetUserId)
      )
    )

  revalidatePath("/team/members")
  revalidatePath("/team")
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

export default async function TeamMembersPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const [members, pendingInvites] = await Promise.all([
    db.query.workspaceMembers.findMany({
      where: eq(workspaceMembers.workspaceId, membership.workspaceId),
      with: { user: true },
    }),
    db.query.workspaceInvites.findMany({
      where: eq(workspaceInvites.workspaceId, membership.workspaceId),
    }),
  ])

  const isOwner = membership.role === "owner"

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Team Members</h1>
        <p className="text-muted-foreground mt-1">
          Manage your workspace members and invitations.
        </p>
      </div>

      {isOwner && (
        <Card>
          <CardHeader>
            <CardTitle>Invite Member</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={handleInvite} className="flex items-end gap-4">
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
                <Select name="role" defaultValue="member">
                  <SelectTrigger className="h-9 w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="viewer">Viewer</SelectItem>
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
      )}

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
                        variant={member.role === "owner" ? "default" : "secondary"}
                      >
                        {member.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(member.createdAt)}
                    </TableCell>
                    {isOwner && (
                      <TableCell className="text-right">
                        {member.role !== "owner" && (
                          <form action={handleRemove}>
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

      {pendingInvites.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invites ({pendingInvites.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead>Expires</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingInvites.map((invite) => (
                  <TableRow key={invite.id}>
                    <TableCell className="font-medium">{invite.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{invite.role}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(invite.createdAt)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(invite.expiresAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
