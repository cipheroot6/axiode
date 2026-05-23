import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers, workspaces } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import {
  getActivityHeatmap,
  getLanguageBreakdown,
  getProjectBreakdown,
  getAICodingStats,
  getAITrend,
  getAgentBreakdown,
} from "@/lib/db/queries/analytics"
import { ActivityLineChart, LanguagePieChart, ProjectBarChart } from "@/components/charts"
import { ExportButton } from "@/components/analytics"
import { AICodingCard } from "@/components/dashboard/AICodingCard"
import { canExportData } from "@/lib/permissions"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { subDays } from "date-fns"

export default async function AnalyticsPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })
  if (!membership) redirect("/onboarding")

  const workspace = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, membership.workspaceId),
  })

  const plan = workspace?.plan
  const canExport = !!(plan && canExportData(plan))

  const to = new Date()
  const from = subDays(to, 30)

  const [heatmap, languages, projects, aiStats, aiTrend, agentBreakdown] =
    await Promise.all([
      getActivityHeatmap(userId, 30),
      getLanguageBreakdown(userId, 30),
      getProjectBreakdown(userId, 30),
      getAICodingStats(userId, 30),
      getAITrend(userId, 30),
      getAgentBreakdown(userId, 30),
    ])

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Analytics</h1>
          <div className="shrink-0">
            <ExportButton
              workspaceId={membership.workspaceId}
              from={from}
              to={to}
              canExport={canExport}
            />
          </div>
        </div>
        <p className="text-sm text-muted-foreground/60 font-medium pr-2 sm:pr-0">
          Explore your coding language distribution, active project breakdowns, and historical development trends.
        </p>
      </div>

      {/* AI Coding Intelligence */}
      <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
        <CardHeader className="p-6">
          <CardTitle className="text-lg font-bold text-white">AI Coding Intelligence</CardTitle>
          <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
            AI-assisted coding ratio, agent usage, and write activity over the last 30 days.
          </p>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-0">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <AICodingCard
              aiRatio={aiStats?.aiRatio ?? 0}
              humanRatio={aiStats?.humanRatio ?? 0}
              topAgent={aiStats?.topAgent ?? null}
              writeRatio={aiStats?.writeRatio ?? 0}
            />

            {/* Agent Breakdown */}
            <Card className="border border-white/[0.04] bg-[#0a0a0b]">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-[11px] font-extrabold tracking-widest text-muted-foreground/60 uppercase">
                  Top Agents
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1">
                {agentBreakdown.length > 0 ? (
                  <div className="space-y-2">
                    {agentBreakdown.slice(0, 3).map((a) => (
                      <div key={a.agent} className="flex items-center justify-between">
                        <span className="text-xs text-white/80 truncate max-w-[140px]">
                          {a.agent}
                        </span>
                        <span className="text-xs text-muted-foreground/70 font-mono tabular-nums">
                          {a.totalLines} lines
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground/50 font-medium pt-1">
                    No agents detected
                  </p>
                )}
              </CardContent>
            </Card>

            {/* AI Trend Summary */}
            <Card className="border border-white/[0.04] bg-[#0a0a0b]">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-[11px] font-extrabold tracking-widest text-muted-foreground/60 uppercase">
                  AI Trend (30d)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1">
                {aiTrend.length > 0 ? (
                  <div className="space-y-1.5">
                    {(() => {
                      const totalAi = aiTrend.reduce((s, d) => s + d.aiLines, 0)
                      const totalHuman = aiTrend.reduce((s, d) => s + d.humanLines, 0)
                      const total = totalAi + totalHuman
                      const trendAiPct = total > 0 ? Math.round((totalAi / total) * 100) : 0
                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">AI-generated</span>
                            <span className="text-xs text-purple-400 font-mono tabular-nums">
                              {totalAi.toLocaleString()} lines ({trendAiPct}%)
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Human-written</span>
                            <span className="text-xs text-emerald-400/90 font-mono tabular-nums">
                              {totalHuman.toLocaleString()} lines ({100 - trendAiPct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden mt-1">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                              style={{ width: `${trendAiPct}%` }}
                            />
                          </div>
                        </>
                      )
                    })()}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground/50 font-medium pt-1">
                    No AI trend data yet
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Daily AI Average */}
            <Card className="border border-white/[0.04] bg-[#0a0a0b]">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-[11px] font-extrabold tracking-widest text-muted-foreground/60 uppercase">
                  Daily Avg
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1">
                {aiTrend.length > 0 ? (
                  <div className="space-y-1.5">
                    {(() => {
                      const avgAi = Math.round(
                        aiTrend.reduce((s, d) => s + d.aiLines, 0) / aiTrend.length
                      )
                      const avgHuman = Math.round(
                        aiTrend.reduce((s, d) => s + d.humanLines, 0) / aiTrend.length
                      )
                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">AI lines/day</span>
                            <span className="text-xs text-purple-400 font-mono tabular-nums">
                              +{avgAi}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Human lines/day</span>
                            <span className="text-xs text-emerald-400/90 font-mono tabular-nums">
                              +{avgHuman}
                            </span>
                          </div>
                          <div className="pt-1.5 border-t border-white/[0.06]">
                            <p className="text-[11px] text-muted-foreground/50 font-medium">
                              Over {aiTrend.length} active days
                            </p>
                          </div>
                        </>
                      )
                    })()}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground/50 font-medium pt-1">
                    Insufficient data
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
        <CardHeader className="p-6">
          <CardTitle className="text-lg font-bold text-white">Activity Timeline</CardTitle>
          <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
            Daily coding activity over the last 30 days.
          </p>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-0">
          <ActivityLineChart data={heatmap} days={30} />
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
          <CardHeader className="p-6">
            <CardTitle className="text-lg font-bold text-white">Languages</CardTitle>
            <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
              Distribution across programming languages.
            </p>
          </CardHeader>
          <CardContent className="px-6 pb-6 pt-0">
            <LanguagePieChart data={languages} />
          </CardContent>
        </Card>

        <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
          <CardHeader className="p-6">
            <CardTitle className="text-lg font-bold text-white">Projects</CardTitle>
            <p className="text-xs text-muted-foreground/50 mt-1 font-medium">
              Hours per project over the last 30 days.
            </p>
          </CardHeader>
          <CardContent className="px-6 pb-6 pt-0">
            <ProjectBarChart data={projects} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
