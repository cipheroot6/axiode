import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaceInvites, workspaces } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { Badge } from "@/components/ui/badge"
import { requireWorkspaceRole, invalidateWorkspaceMemberCache } from "@/lib/auth/guards"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TeamMembers, InviteMemberForm } from "@/components/team"
import { formatDate } from "@/lib/utils"

async function handleInvite(formData: FormData) {
  "use server"
  const session = await getSession()
  if (!session?.user?.id) return

  const workspaceId = formData.get("workspaceId") as string
  if (!workspaceId) return

  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) return

  const email = (formData.get("email") as string)?.trim().toLowerCase()
  const role = formData.get("role") as "co_owner" | "developer"
  if (!email || !role) return

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, workspaceId),
  })
  if (!workspace) return

  const existing = await db.query.workspaceInvites.findFirst({
    where: and(
      eq(workspaceInvites.workspaceId, workspaceId),
      eq(workspaceInvites.email, email)
    ),
  })
  if (existing) return

  const { randomBytes } = await import("crypto")
  const { addDays } = await import("date-fns")

  await db.insert(workspaceInvites).values({
    workspaceId,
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

  const workspaceId = formData.get("workspaceId") as string
  const targetUserId = formData.get("userId") as string
  if (!workspaceId || !targetUserId) return

  const guard = await requireWorkspaceRole(workspaceId, ["primary_owner", "co_owner"])
  if (!guard.success) return
  if (targetUserId === session.user.id) return

  await db
    .delete(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, targetUserId)
      )
    )

  await invalidateWorkspaceMemberCache(workspaceId, targetUserId)

  revalidatePath("/team/members")
  revalidatePath("/team")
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

  if (membership.role !== "primary_owner" && membership.role !== "co_owner") {
    redirect("/team")
  }

  const [members, pendingInvites] = await Promise.all([
    db.query.workspaceMembers.findMany({
      where: eq(workspaceMembers.workspaceId, membership.workspaceId),
      with: { user: true },
    }),
    db.query.workspaceInvites.findMany({
      where: eq(workspaceInvites.workspaceId, membership.workspaceId),
    }),
  ])

  const isOwner = membership.role === "primary_owner" || membership.role === "co_owner"

  const formattedMembers = members.map((m) => ({
    ...m,
    joinedAt: formatDate(m.createdAt),
  }))

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Team Members</h1>
        <p className="text-muted-foreground mt-1">
          Manage your workspace members and invitations.
        </p>
      </div>

      {isOwner && <InviteMemberForm handleInvite={handleInvite} workspaceId={membership.workspaceId} />}

      <TeamMembers
        members={formattedMembers}
        currentUserId={userId}
        isOwner={isOwner}
        handleRemove={handleRemove}
        workspaceId={membership.workspaceId}
      />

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
