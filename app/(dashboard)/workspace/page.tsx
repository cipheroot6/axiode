export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces, users } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { PLANS } from "@/lib/constants"
import { formatDate } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { WorkspaceNameForm } from "@/components/owner/WorkspaceNameForm"
import { InviteCopyButton } from "@/components/owner/InviteCopyButton"
import { DeleteWorkspaceSection } from "@/components/owner/DeleteWorkspaceSection"
import { LeaveWorkspaceSection } from "@/components/owner/LeaveWorkspaceSection"

export default async function WorkspacePage() {
  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const userId = session.user.id

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, membership.workspaceId),
  })
  if (!workspace) redirect("/onboarding")

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  })
  const userEmail = user?.email ?? ""

  const currentPlan = workspace.plan as keyof typeof PLANS | null
  const isOwner = membership.role === "primary_owner"
  const isCoOwner = membership.role === "co_owner"

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-3xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Workspace</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Manage your workspace settings and subscription.
        </p>
      </div>

      {/* Workspace Name */}
      <Card className="border border-white/[0.04] bg-[#0a0a0b]">
        <CardHeader>
          <CardTitle>Workspace Name</CardTitle>
          <CardDescription>
            {isOwner || isCoOwner 
              ? "Update your workspace display name." 
              : "The display name of this workspace."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isOwner || isCoOwner ? (
            <WorkspaceNameForm
              workspaceId={workspace.id}
              currentName={workspace.name}
            />
          ) : (
            <p className="text-sm font-semibold text-white">{workspace.name}</p>
          )}
        </CardContent>
      </Card>

      {/* Workspace Slug */}
      <Card className="border border-white/[0.04] bg-[#0a0a0b]">
        <CardHeader>
          <CardTitle>Workspace Slug</CardTitle>
          <CardDescription>Your unique workspace identifier.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm font-mono text-muted-foreground">{workspace.slug}</p>
        </CardContent>
      </Card>

      {/* Plan & Subscription */}
      <Card className="border border-white/[0.04] bg-[#0a0a0b]">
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
            <span className="text-sm font-medium text-white">
              {currentPlan ? PLANS[currentPlan].maxDevs : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Trial ends</span>
            <span className="text-sm font-medium text-white">
              {workspace.trialEndsAt
                ? formatDate(new Date(workspace.trialEndsAt))
                : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Created</span>
            <span className="text-sm font-medium text-white">
              {formatDate(new Date(workspace.createdAt))}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Invite Link - Only for Owners/Co-owners */}
      {(isOwner || isCoOwner) && (
        <Card className="border border-white/[0.04] bg-[#0a0a0b]">
          <CardHeader>
            <CardTitle>Invite Link</CardTitle>
            <CardDescription>Share this link to invite team members to this workspace.</CardDescription>
          </CardHeader>
          <CardContent>
            <InviteCopyButton
              workspaceId={workspace.id}
              inviteUrl={`${(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").endsWith("/") ? (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").slice(0, -1) : (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")}/join/${workspace.slug}?t=${workspace.inviteToken}`}
            />
          </CardContent>
        </Card>
      )}

      {/* Danger Zone Sections */}
      <section className="pt-4">
        {isOwner ? (
          <DeleteWorkspaceSection
            workspaceId={workspace.id}
            workspaceName={workspace.name}
            ownerEmail={userEmail}
          />
        ) : (
          <LeaveWorkspaceSection
            workspaceId={workspace.id}
            workspaceName={workspace.name}
          />
        )}
      </section>
    </div>
  )
}
