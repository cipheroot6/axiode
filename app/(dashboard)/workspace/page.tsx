import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { PLANS } from "@/lib/constants"
import { formatDate } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { WorkspaceNameForm } from "@/components/owner/WorkspaceNameForm"

export default async function WorkspacePage() {
  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.userId, session.user.id),
      inArray(workspaceMembers.role, ["primary_owner", "co_owner"])
    ),
  })
  if (!membership) redirect("/dashboard")

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, membership.workspaceId),
  })
  if (!workspace) redirect("/onboarding")

  const memberCount = await db
    .select({ count:workspaceMembers.id })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, membership.workspaceId))

  const currentPlan = workspace.plan as keyof typeof PLANS | null

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-3xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Workspace</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Manage your workspace settings and subscription.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Workspace Name</CardTitle>
          <CardDescription>Update your workspace display name.</CardDescription>
        </CardHeader>
        <CardContent>
          <WorkspaceNameForm
            workspaceId={workspace.id}
            currentName={workspace.name}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Workspace Slug</CardTitle>
          <CardDescription>Your unique workspace identifier.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm font-mono text-muted-foreground">{workspace.slug}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Plan & Subscription</CardTitle>
          <CardDescription>Your current billing plan and status.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Plan</span>
            <Badge variant="default">
              {currentPlan ? PLANS[currentPlan].name : "Trial"}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Status</span>
            <Badge
              variant={
                workspace.subscriptionStatus === "active" ||
                workspace.subscriptionStatus === "trialing"
                  ? "default"
                  : "secondary"
              }
            >
              {workspace.subscriptionStatus ?? "No subscription"}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Max Devs</span>
            <span className="text-sm font-medium">
              {currentPlan ? PLANS[currentPlan].maxDevs : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Trial ends</span>
            <span className="text-sm font-medium">
              {workspace.trialEndsAt
                ? formatDate(new Date(workspace.trialEndsAt))
                : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Created</span>
            <span className="text-sm font-medium">
              {formatDate(new Date(workspace.createdAt))}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invite Link</CardTitle>
          <CardDescription>Share this link to invite team members.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm font-mono text-muted-foreground break-all">
            {`${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/join/${workspace.slug}?t=${workspace.inviteToken}`}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
