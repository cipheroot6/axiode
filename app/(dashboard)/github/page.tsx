import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, githubConnections } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { formatDate } from "@/lib/utils"
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  AlertCircle, 
  CheckCircle2, 
  GitCommit, 
  GitBranch, 
  Clock, 
  ShieldCheck, 
  ArrowUpRight
} from "lucide-react"
import { GithubIcon as Github } from "@/components/shared/github-icon"
import { ConnectGitHubButton } from "@/components/shared/connect-github-button"
import { SyncNowButton, DisconnectGitHubButton } from "@/components/shared"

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
    <div className="relative min-h-[calc(100vh-4rem)] p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full overflow-hidden">
      {/* Decorative Glows */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none -z-10" />
      <div className="absolute bottom-10 left-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-[120px] pointer-events-none -z-10" />

      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-white/[0.04] pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-white/90 to-white/60 bg-clip-text text-transparent">
              GitHub Integration
            </h1>
            <Badge className="bg-white/[0.04] hover:bg-white/[0.06] text-white/70 border border-white/[0.08] text-[10px] uppercase font-bold tracking-widest px-2 py-0.5">
              Beta
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground/80 font-medium">
            Sync repositories, track developer events, and automate log entries directly into Axiode.
          </p>
        </div>
        
        {isConnected && connection.username && (
          <a
            href={`https://github.com/${connection.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] text-xs font-semibold text-white/80 hover:bg-white/[0.06] hover:text-white transition-all group"
          >
            <Github className="size-4 text-white/70 group-hover:text-white" />
            <span>@{connection.username}</span>
            <ArrowUpRight className="size-3 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Status card - Left side (Span 2) */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border border-white/[0.05] bg-[#0c0c0e]/80 backdrop-blur-xl overflow-hidden relative shadow-xl shadow-black/40">
            {/* Status accent top border */}
            <div className={`absolute top-0 left-0 right-0 h-[2px] ${
              isConnected ? "bg-gradient-to-r from-emerald-500 via-emerald-400 to-indigo-500" : "bg-gradient-to-r from-zinc-700 via-zinc-600 to-zinc-700"
            }`} />
            
            <CardHeader className="p-6 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className={`flex size-12 items-center justify-center rounded-2xl border transition-all duration-300 ${
                    isConnected 
                      ? "bg-emerald-500/[0.03] border-emerald-500/20 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.1)]" 
                      : "bg-white/[0.02] border-white/[0.06] text-white/60"
                  }`}>
                    <Github className="size-6" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-bold text-white tracking-tight">
                      Connection Status
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5 font-medium">
                      {isConnected
                        ? `Linked with account @${connection.username}`
                        : "Not connected to a GitHub account"}
                    </p>
                  </div>
                </div>

                <div>
                  {isConnected ? (
                    <Badge className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/15 text-xs font-semibold px-2.5 py-0.5 flex items-center gap-1 shadow-[0_2px_8px_rgba(16,185,129,0.05)]">
                      <CheckCircle2 className="size-3 shrink-0 text-emerald-400 animate-pulse" />
                      Connected
                    </Badge>
                  ) : connection ? (
                    <Badge variant="secondary" className="bg-white/[0.04] border border-white/[0.08] text-white/80 hover:bg-white/[0.08] text-xs font-semibold px-2.5 py-0.5">
                      Disconnected
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-white/[0.08] text-muted-foreground text-xs font-semibold px-2.5 py-0.5">
                      Not Linked
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6 pt-2 space-y-6">
              {isConnected ? (
                <div className="space-y-4">
                  <div className="space-y-2.5 rounded-2xl border border-white/[0.04] bg-white/[0.01] p-5 text-sm leading-relaxed text-white/80 shadow-inner">
                    <p>
                      Axiode is active and listening to commits and push event webhooks from your synced GitHub repositories. Your coding hours will automatically log on commit triggers.
                    </p>
                    {connection.lastSyncedAt && (
                      <div className="flex items-center gap-2 text-muted-foreground text-xs font-semibold mt-3 pt-3 border-t border-white/[0.04]">
                        <Clock className="size-3.5 text-indigo-400" />
                        <span>Last successfully synced:</span>
                        <span className="text-white/90 font-bold bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">{formatDate(connection.lastSyncedAt)}</span>
                      </div>
                    )}
                  </div>
                  
                  {/* Additional stats/details placeholder */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-white/[0.03] bg-white/[0.005] hover:border-white/[0.06] transition-colors">
                      <p className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Scope Authorization</p>
                      <p className="text-sm font-semibold text-white/90 mt-1 flex items-center gap-1.5">
                        <ShieldCheck className="size-4 text-emerald-400" />
                        read:user, repo
                      </p>
                    </div>
                    <div className="p-4 rounded-xl border border-white/[0.03] bg-white/[0.005] hover:border-white/[0.06] transition-colors">
                      <p className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Webhook Status</p>
                      <p className="text-sm font-semibold text-white/90 mt-1 flex items-center gap-1.5">
                        <CheckCircle2 className="size-4 text-emerald-400 animate-pulse" />
                        Active & Listening
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex gap-4 rounded-2xl border border-yellow-500/10 bg-yellow-500/[0.02] p-5 text-sm leading-relaxed text-white/80 shadow-md">
                    <AlertCircle className="size-5 shrink-0 text-yellow-400 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold text-white">Action Required</p>
                      <p className="text-xs text-muted-foreground font-medium">
                        To track repository-level contributions and automate coding sessions based on git commits, connect your GitHub account.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-start gap-3">
                    <ConnectGitHubButton />
                    {connection && <DisconnectGitHubButton />}
                  </div>
                </div>
              )}
            </CardContent>

            {isConnected && (
              <CardFooter className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-white/[0.04] bg-[#09090b]/55 px-6 py-4">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-white/80">Need to trigger manual synchronization?</p>
                  <p className="text-[10px] text-muted-foreground">This pulls the latest commits across active repositories.</p>
                </div>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <DisconnectGitHubButton />
                  <SyncNowButton />
                </div>
              </CardFooter>
            )}
          </Card>
        </div>

        {/* Feature info & documentation column - Right side */}
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-sm uppercase tracking-widest font-extrabold text-muted-foreground/60">How it works</h2>
            <p className="text-xs text-muted-foreground font-medium">Automatic tracking, zero-configuration overhead.</p>
          </div>

          <div className="space-y-4">
            {/* Feature 1 */}
            <div className="p-5 rounded-2xl border border-white/[0.03] bg-white/[0.005] hover:border-white/[0.06] transition-all duration-300 group flex items-start gap-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/5 border border-indigo-500/10 text-indigo-400 group-hover:scale-105 transition-transform duration-300">
                <GitCommit className="size-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">Commit Tracking</h3>
                <p className="text-xs text-muted-foreground/80 leading-relaxed font-medium">
                  We match git commit email addresses with your Axiode account to log coding sessions without running local background scripts.
                </p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="p-5 rounded-2xl border border-white/[0.03] bg-white/[0.005] hover:border-white/[0.06] transition-all duration-300 group flex items-start gap-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-purple-500/5 border border-purple-500/10 text-purple-400 group-hover:scale-105 transition-transform duration-300">
                <GitBranch className="size-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors">Branch & Repo Filter</h3>
                <p className="text-xs text-muted-foreground/80 leading-relaxed font-medium">
                  Only contributions to your primary branch and authorized repositories trigger logging, preventing noise in your active workspace dashboard.
                </p>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="p-5 rounded-2xl border border-white/[0.03] bg-white/[0.005] hover:border-white/[0.06] transition-all duration-300 group flex items-start gap-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/5 border border-emerald-500/10 text-emerald-400 group-hover:scale-105 transition-transform duration-300">
                <Clock className="size-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">Smart Session Estimation</h3>
                <p className="text-xs text-muted-foreground/80 leading-relaxed font-medium">
                  Our system groups consecutive commits into visual coding sessions, estimating exact working hours dynamically based on commit intervals.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
