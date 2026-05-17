import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, githubConnections } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { triggerGitHubSync } from "@/actions/github"
import { formatDate } from "@/lib/utils"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export default async function GitHubPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const connection = await db.query.githubConnections.findFirst({
    where: eq(githubConnections.userId, userId),
  })

  const isConnected = connection && !connection.disconnected

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">GitHub</h1>
        <p className="text-muted-foreground mt-1">
          Manage your GitHub integration.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Connection Status</CardTitle>
          <CardDescription>
            {isConnected
              ? `Connected as @${connection.username}`
              : "Not connected to GitHub"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Status:</span>
            {isConnected ? (
              <Badge>Connected</Badge>
            ) : connection ? (
              <Badge variant="secondary">Disconnected</Badge>
            ) : (
              <Badge variant="outline">Not connected</Badge>
            )}
          </div>
          {isConnected && connection.lastSyncedAt && (
            <p className="text-sm text-muted-foreground">
              Last synced: {formatDate(connection.lastSyncedAt)}
            </p>
          )}
        </CardContent>
        {isConnected && (
          <CardFooter>
            <form action={async () => { await triggerGitHubSync(); }}>
              <Button type="submit">Sync now</Button>
            </form>
          </CardFooter>
        )}
      </Card>
    </div>
  )
}
