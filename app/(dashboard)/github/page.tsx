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
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react"
import { GithubIcon as Github } from "@/components/shared/github-icon"
import { ConnectGitHubButton } from "@/components/shared/connect-github-button"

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
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">GitHub Integration</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Sync your repositories and automate commit logging directly inside your DevPulse workspace.
        </p>
      </div>

      <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative max-w-2xl">
        <CardHeader className="p-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-white/[0.03] border border-white/[0.06] text-white">
              <Github className="size-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold text-white">Connection Status</CardTitle>
              <p className="text-xs text-muted-foreground/50 mt-0.5 font-medium">
                {isConnected
                  ? `Linked as @${connection.username}`
                  : "Not connected to GitHub"}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-6 pb-6 pt-2 space-y-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground font-medium">Status:</span>
            {isConnected ? (
              <Badge className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/15 text-xs font-semibold px-2 py-0.5 flex items-center">
                <CheckCircle2 className="size-3 mr-1 shrink-0 text-emerald-400" />
                Connected
              </Badge>
            ) : connection ? (
              <Badge variant="secondary" className="bg-white/[0.04] border-none text-white/80 hover:bg-white/[0.08] text-xs font-semibold px-2 py-0.5">
                Disconnected
              </Badge>
            ) : (
              <Badge variant="outline" className="border-white/[0.08] text-muted-foreground text-xs font-semibold px-2 py-0.5">
                Not connected
              </Badge>
            )}
          </div>

          {isConnected ? (
            <div className="space-y-2 rounded-xl border border-white/[0.04] bg-white/[0.01] p-4 text-xs font-medium leading-relaxed text-white/80">
              <p>
                DevPulse is active and listening to commits and push event webhooks from your synced GitHub repositories. Your coding hours will automatically log on commit triggers.
              </p>
              {connection.lastSyncedAt && (
                <p className="text-muted-foreground text-[11px] font-semibold mt-2">
                  Last synced: <span className="text-white/80 font-bold">{formatDate(connection.lastSyncedAt)}</span>
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs leading-relaxed text-white/80">
                <AlertCircle className="size-4 shrink-0 text-muted-foreground mt-0.5" />
                <p>
                  To track repository-level contributions and automate coding sessions based on git commits, connect your GitHub account.
                </p>
              </div>
              <ConnectGitHubButton />
            </div>
          )}
        </CardContent>

        {isConnected && (
          <CardFooter className="-mx-6 -mb-6 flex items-center justify-between border-t border-white/[0.04] bg-[#0c0c0e]/50 p-6 mt-2">
            <span className="text-xs text-muted-foreground font-medium">Sync repository changes manually:</span>
            <form action={async () => {
              "use server"
              await triggerGitHubSync()
            }}>
              <Button type="submit" className="bg-white text-black hover:bg-white/90 font-semibold transition-colors flex items-center gap-2 text-xs sm:text-sm py-1.5 sm:py-2 px-3 sm:px-4">
                <RefreshCw className="size-3.5" />
                Sync Now
              </Button>
            </form>
          </CardFooter>
        )}
      </Card>
    </div>
  )
}
