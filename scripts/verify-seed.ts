/**
 * Verify seed data metrics against targets.
 * Usage: node --import ./scripts/test-loader.js --experimental-strip-types scripts/verify-seed.ts
 */
import { config } from "dotenv"
import postgres from "postgres"
import { drizzle } from "drizzle-orm/postgres-js"
import { sql, eq, and, gte, lt } from "drizzle-orm"
import { subDays } from "date-fns"
import * as schema from "../lib/db/schema"

config({ path: ".env.local" })

const MICRO_THRESHOLD = 900
const HOURLY_RATE = 75
// Use America/New_York (EDT = UTC-4 in June) for realistic demo numbers
const DEMO_TZ = "America/New_York"
const WORKSPACES = [
  { slug: "foxlight-studio", name: "Foxlight Studio (Basic)" },
  { slug: "wavelength-labs", name: "Wavelength Labs (Growth)" },
  { slug: "crestline-digital", name: "Crestline Digital (Scale)" },
]

async function main() {
  const dbUrl = process.env.DATABASE_URL
  if (!dbUrl) { console.error("DATABASE_URL not set"); process.exit(1) }

  const client = postgres(dbUrl, { max: 1, prepare: false })
  const db = drizzle(client, { schema })

  for (const ws of WORKSPACES) {
    console.log(`\n╔══════════════════════════════════════════════════╗`)
    console.log(`║  ${ws.name}`)
    console.log(`╚══════════════════════════════════════════════════╝`)

    const [workspace] = await db.select({ id: schema.workspaces.id })
      .from(schema.workspaces)
      .where(eq(schema.workspaces.slug, ws.slug))
      .limit(1)
    if (!workspace) {
      console.log("  ✗ Workspace not found")
      continue
    }

    const since = subDays(new Date(), 7)

    // Totals
    const [totals] = await db.select({
      totalSeconds: sql<number>`COALESCE(SUM(${schema.codingSessions.durationSeconds}), 0)`,
      sessionCount: sql<number>`COUNT(*)`,
      activeDevs: sql<number>`COUNT(DISTINCT ${schema.codingSessions.userId})`,
    }).from(schema.codingSessions)
      .where(and(
        eq(schema.codingSessions.workspaceId, workspace.id),
        gte(schema.codingSessions.startedAt, since)
      ))

    // Micro-sessions
    const [microStats] = await db.select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`COALESCE(SUM(${schema.codingSessions.durationSeconds}), 0)`,
    }).from(schema.codingSessions)
      .where(and(
        eq(schema.codingSessions.workspaceId, workspace.id),
        gte(schema.codingSessions.startedAt, since),
        lt(schema.codingSessions.durationSeconds, MICRO_THRESHOLD),
        sql`${schema.codingSessions.durationSeconds} > 0`
      ))

    // Off-hours sessions (using same query as billing insights)
    const [offHoursStats] = await db.select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`COALESCE(SUM(${schema.codingSessions.durationSeconds}), 0)`,
    }).from(schema.codingSessions)
      .where(and(
        eq(schema.codingSessions.workspaceId, workspace.id),
        gte(schema.codingSessions.startedAt, since),
        sql`(
          EXTRACT(DOW FROM ${schema.codingSessions.startedAt} AT TIME ZONE 'UTC' AT TIME ZONE ${DEMO_TZ}) IN (0, 6)
          OR EXTRACT(HOUR FROM ${schema.codingSessions.startedAt} AT TIME ZONE 'UTC' AT TIME ZONE ${DEMO_TZ}) < 9
          OR EXTRACT(HOUR FROM ${schema.codingSessions.startedAt} AT TIME ZONE 'UTC' AT TIME ZONE ${DEMO_TZ}) >= 17
        )`
      ))

    const totalHours = (totals.totalSeconds / 3600).toFixed(1)
    const microHours = (microStats.totalSeconds / 3600).toFixed(1)
    const offHoursHours = (offHoursStats.totalSeconds / 3600).toFixed(1)
    const highRiskSeconds = Number(microStats.totalSeconds) + Number(offHoursStats.totalSeconds)
    const highRiskHours = (highRiskSeconds / 3600).toFixed(1)
    const annualRecovery = (highRiskSeconds / 3600) * HOURLY_RATE * 52

    // Check double-counting
    const [dualCount] = await db.select({
      count: sql<number>`COUNT(*)`,
      totalSeconds: sql<number>`COALESCE(SUM(${schema.codingSessions.durationSeconds}), 0)`,
    }).from(schema.codingSessions)
      .where(and(
        eq(schema.codingSessions.workspaceId, workspace.id),
        gte(schema.codingSessions.startedAt, since),
        lt(schema.codingSessions.durationSeconds, MICRO_THRESHOLD),
        sql`(
          EXTRACT(DOW FROM ${schema.codingSessions.startedAt} AT TIME ZONE 'UTC') IN (0, 6)
          OR EXTRACT(HOUR FROM ${schema.codingSessions.startedAt} AT TIME ZONE 'UTC') < 9
          OR EXTRACT(HOUR FROM ${schema.codingSessions.startedAt} AT TIME ZONE 'UTC') >= 17
        )`
      ))

    console.log(`  Active devs        : ${totals.activeDevs}`)
    console.log(`  Total sessions     : ${totals.sessionCount}`)
    console.log(`  Total hours        : ${totalHours}h`)
    console.log(`  ─────────────────────────────────────────`)
    console.log(`  Micro sessions     : ${microStats.count} (${microHours}h)`)
    console.log(`  Off-hours sessions : ${offHoursStats.count} (${offHoursHours}h)`)
    console.log(`  Double-counted     : ${dualCount.count} (${(dualCount.totalSeconds / 3600).toFixed(1)}h)`)
    console.log(`  High-risk hours    : ${highRiskHours}h`)
    console.log(`  Annual recovery    : $${annualRecovery.toLocaleString("en-US", { maximumFractionDigits: 0 })}`)
  }
}

main().catch((err) => { console.error("Verify failed:", err); process.exit(1) })
