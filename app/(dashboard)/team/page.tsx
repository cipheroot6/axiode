export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

function getInitials(name: string | null): string {
  if (!name) return "?"
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export default async function TeamPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const members = await db.query.workspaceMembers.findMany({
    where: eq(workspaceMembers.workspaceId, membership.workspaceId),
    with: { user: true },
  })

  const owners = members.filter((m) => m.role === "primary_owner")
  const memberCount = members.length
  const currentUserMember = members.find((m) => m.userId === userId)

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Team</h1>
        <p className="text-muted-foreground mt-1">
          {memberCount} {memberCount === 1 ? "member" : "members"}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Total Members</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{memberCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Owners</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{owners.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Your Role</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant={currentUserMember?.role === "primary_owner" || currentUserMember?.role === "co_owner" ? "default" : "secondary"}>
              {currentUserMember?.role ?? "Unknown"}
            </Badge>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Members</h2>
        {members.map((member) => (
          <div
            key={member.id}
            className="flex items-center gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 transition-all hover:border-white/[0.12]"
          >
            <Avatar>
              <AvatarFallback>{getInitials(member.user?.name ?? null)}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">
                {member.user?.name ?? "Unnamed"}
              </p>
              <p className="text-sm text-muted-foreground truncate">
                {member.user?.email}
              </p>
            </div>
            <Badge variant={member.role === "primary_owner" || member.role === "co_owner" ? "default" : "secondary"}>
              {member.role}
            </Badge>
          </div>
        ))}
        {members.length === 0 && (
          <p className="text-sm text-muted-foreground py-4">No members found.</p>
        )}
      </div>
    </div>
  )
}
