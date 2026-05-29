import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { apiKeys, workspaceMembers, workspaces, users } from "@/lib/db/schema"
import { eq, desc } from "drizzle-orm"
import { ApiKeyManager } from "./api-key-manager"
import { ProfileForm } from "@/components/settings/profile-form"
import { PasswordForm } from "@/components/settings/password-form"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

import { DeleteAccountSection } from "@/components/settings/delete-account-section"

export default async function SettingsPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const [userResult, membership, userApiKeys] = await Promise.all([
    db
      .select({
        name: users.name,
        email: users.email,
        image: users.image,
        oauthImage: users.oauthImage,
        password: users.password,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),
    db.query.workspaceMembers.findFirst({
      where: eq(workspaceMembers.userId, userId),
    }),
    db.query.apiKeys.findMany({
      where: eq(apiKeys.userId, userId),
      orderBy: [desc(apiKeys.createdAt)],
    }),
  ])

  const dbUser = userResult[0]

  const profileUser = dbUser || {
    name: session.user.name ?? null,
    email: session.user.email ?? "",
    image: session.user.image ?? null,
    oauthImage: null,
  }

  if (!membership) redirect("/onboarding")

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, membership.workspaceId),
  })

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-3xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Settings</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Manage your account and API keys.
        </p>
      </div>

      <section>
        <ProfileForm user={profileUser} />
      </section>

      <section>
        <PasswordForm hasPassword={!!dbUser?.password} userEmail={profileUser.email} />
      </section>

      {(membership.role === "primary_owner" || membership.role === "co_owner") && workspace && (
        <Card>
          <CardHeader>
            <CardTitle>Workspace</CardTitle>
            <CardDescription>Quick overview of your workspace.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Name</span>
              <span className="text-sm font-medium">{workspace.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Plan</span>
              <Badge variant="default">{workspace.plan ?? "Trial"}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Slug</span>
              <span className="text-sm font-mono text-muted-foreground">{workspace.slug}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {membership.role === "developer" && (
        <section>
          <ApiKeyManager
            initialKeys={userApiKeys.map((key) => ({
              id: key.id,
              name: key.name,
              lastUsedAt: key.lastUsedAt,
              createdAt: key.createdAt,
            }))}
          />
        </section>
      )}

      <section>
        <DeleteAccountSection />
      </section>
    </div>
  )
}
