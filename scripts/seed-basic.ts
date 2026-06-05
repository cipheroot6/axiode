/**
 * Basic Tier — Demo Seed Script
 *
 * Seeds "Foxlight Studio" workspace with 1 owner + 4 developers,
 * coding sessions across 2 projects.
 *
 * Session design (US business hours in UTC):
 *   - Main sessions:  16-20 UTC (9am-1pm PST, 12pm-4pm EST), weekdays only
 *   - Micro-sessions:  9-13/dev (180-1020s), 16-18 UTC, weekdays
 *   - Off-hours:       1-2/dev (30min-1.5h), weekends or early/late weekday
 *
 * Usage: node --import ./scripts/test-loader.js --experimental-strip-types scripts/seed-basic.ts
 */
import { config } from "dotenv"
import postgres from "postgres"
import { drizzle } from "drizzle-orm/postgres-js"
import bcrypt from "bcryptjs"
import { randomBytes } from "crypto"
import { eq } from "drizzle-orm"
import * as schema from "../lib/db/schema"

config({ path: ".env.local" })

const PASSWORD = "Demo@123"
const SALT_ROUNDS = 12

// ── Developers ────────────────────────────────────────────────────────────────
const DEVELOPERS: Array<{ name: string; email: string; weeklyHours: number }> = [
  { name: "Sarah Chen",      email: "sarah@foxlightstudio.com",   weeklyHours: 32.5 },
  { name: "Malik Johnson",   email: "malik@foxlightstudio.com",   weeklyHours: 30.5 },
  { name: "Petra Novak",     email: "petra@foxlightstudio.com",   weeklyHours: 31.0 },
  { name: "Owen Fitzgerald", email: "owen@foxlightstudio.com",    weeklyHours: 28.5 },
]

const OWNER = { name: "Elena Vasquez", email: "elena@foxlightstudio.com" }

// ── Project teams by index ────────────────────────────────────────────────────
const PROJECT_TEAMS: Array<{ project: string; start: number; count: number; language: string }> = [
  { project: "brightpath-website", start: 0, count: 2, language: "TypeScript" },
  { project: "nova-webapp",        start: 2, count: 2, language: "TypeScript" },
]

function getProjectForDev(index: number): { project: string; language: string } {
  for (const t of PROJECT_TEAMS) {
    if (index >= t.start && index < t.start + t.count) {
      return { project: t.project, language: t.language }
    }
  }
  return { project: "brightpath-website", language: "TypeScript" }
}

// ── Session generation helpers ──────────────────────────────────────────────
const CATEGORIES = ["coding", "debugging", "building", "ai coding", "code reviewing"] as const
const CAT_WEIGHTS = [0.45, 0.20, 0.15, 0.12, 0.08]

function pickCategory(): string {
  const r = Math.random()
  let acc = 0
  for (let i = 0; i < CATEGORIES.length; i++) {
    acc += CAT_WEIGHTS[i]
    if (r < acc) return CATEGORIES[i]
  }
  return "coding"
}

function isWriteCategory(cat: string): boolean {
  return cat === "coding" || cat === "building" || cat === "ai coding"
}

/**
 * Generate main coding sessions across weekdays, June 1-5 (Mon-Fri).
 * Hours are 14-20 UTC (US business hours).
 * Total duration approximates weeklyHours.
 */
function generateSessions(
  userId: string,
  workspaceId: string,
  weeklyHours: number,
  primaryProject: string,
  language: string,
  canWrite: boolean,
): Array<typeof schema.codingSessions.$inferInsert> {
  const totalSeconds = Math.round(weeklyHours * 3600)
  const sessions: Array<typeof schema.codingSessions.$inferInsert> = []
  const numSessions = Math.max(4, Math.min(8, Math.round(weeklyHours / 5)))

  const baseSeconds = Math.floor(totalSeconds / numSessions)
  const sessionSeconds: number[] = []
  let remaining = totalSeconds
  for (let i = 0; i < numSessions; i++) {
    if (i === numSessions - 1) {
      sessionSeconds.push(remaining)
    } else {
      const variance = Math.floor(baseSeconds * (0.70 + Math.random() * 0.60))
      const maxAllowed = remaining - (numSessions - i - 1) * 3600
      sessionSeconds.push(Math.min(variance, maxAllowed))
      remaining -= sessionSeconds[sessionSeconds.length - 1]
    }
  }

  const weekStart = new Date("2026-06-01T00:00:00Z")
  const usedDays = new Set<number>()

  for (let i = 0; i < numSessions; i++) {
    let secs = sessionSeconds[i]
    if (secs < 300) continue

    // Weekdays only (Mon-Fri, dayOffset 0-4)
    let dayOffset: number
    if (i < 5) {
      let attempts = 0
      do {
        dayOffset = Math.floor(Math.random() * 5)
        attempts++
      } while (usedDays.has(dayOffset) && attempts < 20)
      usedDays.add(dayOffset)
    } else {
      dayOffset = Math.floor(Math.random() * 5)
    }

    // Business hours: 16-20 UTC (safe for US timezones + UTC)
    const hour = 16 + Math.floor(Math.random() * 4) // 16-19
    const minute = Math.floor(Math.random() * 4) * 15
    const startDate = new Date(weekStart)
    startDate.setUTCDate(startDate.getUTCDate() + dayOffset)
    startDate.setUTCHours(hour, minute, 0, 0)
    const endDate = new Date(startDate.getTime() + secs * 1000)

    const cat = pickCategory()
    sessions.push({
      userId,
      workspaceId,
      project: primaryProject,
      language,
      durationSeconds: secs,
      source: "ide",
      category: cat,
      isWrite: canWrite && isWriteCategory(cat),
      startedAt: startDate,
      endedAt: endDate,
    })
  }

  return sessions
}

/**
 * Generate micro-sessions (< 15 min) during business hours.
 * These represent quick context-switches, small fixes, drive-by commits.
 */
function generateMicroSessions(
  userId: string,
  workspaceId: string,
  project: string,
  language: string,
  canWrite: boolean,
  count: number,
): Array<typeof schema.codingSessions.$inferInsert> {
  const sessions: Array<typeof schema.codingSessions.$inferInsert> = []
  const weekStart = new Date("2026-06-01T00:00:00Z")
  const categories = ["debugging", "code reviewing", "debugging", "coding"]

  for (let i = 0; i < count; i++) {
    const secs = 180 + Math.floor(Math.random() * 840) // 3-17 min
    const dayOffset = Math.floor(Math.random() * 5) // Mon-Fri
    const hour = 16 + Math.floor(Math.random() * 3) // 16-18 UTC
    const minute = Math.floor(Math.random() * 4) * 15
    const startDate = new Date(weekStart)
    startDate.setUTCDate(startDate.getUTCDate() + dayOffset)
    startDate.setUTCHours(hour, minute, 0, 0)
    const endDate = new Date(startDate.getTime() + secs * 1000)
    const cat = categories[Math.floor(Math.random() * categories.length)]

    sessions.push({
      userId,
      workspaceId,
      project,
      language,
      durationSeconds: secs,
      source: "ide",
      category: cat,
      isWrite: canWrite && isWriteCategory(cat),
      startedAt: startDate,
      endedAt: endDate,
    })
  }

  return sessions
}

/**
 * Generate off-hours sessions (weekend or outside 9-5 in viewer's timezone).
 * These represent late-night coding, weekend catch-up, or early-morning work.
 */
function generateOffHoursSessions(
  userId: string,
  workspaceId: string,
  project: string,
  language: string,
  canWrite: boolean,
  count: number,
): Array<typeof schema.codingSessions.$inferInsert> {
  const sessions: Array<typeof schema.codingSessions.$inferInsert> = []
  const weekStart = new Date("2026-06-01T00:00:00Z")
  const categories = ["debugging", "coding", "building"]

  for (let i = 0; i < count; i++) {
    const secs = 1800 + Math.floor(Math.random() * 3600) // 30min-1.5h
    const isWeekend = Math.random() < 0.6
    let dayOffset: number
    let hour: number

    if (isWeekend) {
      dayOffset = 5 + Math.floor(Math.random() * 2) // Sat-Sun
      hour = 10 + Math.floor(Math.random() * 10) // 10-19 UTC
    } else {
      dayOffset = Math.floor(Math.random() * 5) // Mon-Fri
      hour = Math.random() < 0.5
        ? Math.floor(Math.random() * 8) // 0-7 UTC (before 9am EST)
        : 21 + Math.floor(Math.random() * 2) // 21-22 UTC (after 5pm EDT)
    }

    const minute = Math.floor(Math.random() * 4) * 15
    const startDate = new Date(weekStart)
    startDate.setUTCDate(startDate.getUTCDate() + dayOffset)
    startDate.setUTCHours(hour, minute, 0, 0)
    const endDate = new Date(startDate.getTime() + secs * 1000)
    const cat = categories[Math.floor(Math.random() * categories.length)]

    sessions.push({
      userId,
      workspaceId,
      project,
      language,
      durationSeconds: secs,
      source: "ide",
      category: cat,
      isWrite: canWrite && isWriteCategory(cat),
      startedAt: startDate,
      endedAt: endDate,
    })
  }

  return sessions
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  const dbUrl = process.env.DATABASE_URL
  if (!dbUrl) { console.error("DATABASE_URL not set"); process.exit(1) }

  const client = postgres(dbUrl, { max: 1, prepare: false })
  const db = drizzle(client, { schema })

  // Check if workspace already exists
  const existing = await db.select({ id: schema.workspaces.id })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.slug, "foxlight-studio"))
    .limit(1)
  if (existing.length > 0) {
    console.log("→ Foxlight Studio already seeded, skipping.")
    return
  }

  const hashedPassword = await bcrypt.hash(PASSWORD, SALT_ROUNDS)

  // ── Create workspace ──────────────────────────────────────────────────────
  console.log("→ Creating workspace: Foxlight Studio...")
  const inviteToken = randomBytes(16).toString("hex")
  const [workspace] = await db.insert(schema.workspaces).values({
    name: "Foxlight Studio",
    slug: "foxlight-studio",
    plan: "basic",
    inviteToken,
    subscriptionStatus: "active",
  }).returning()
  if (!workspace?.id) { console.error("Failed to create workspace"); process.exit(1) }
  console.log(`  ✓ Workspace: ${workspace.id}`)

  // ── Create owner (Elena Vasquez) ──────────────────────────────────────────
  console.log("→ Creating owner: Elena Vasquez...")
  const [owner] = await db.insert(schema.users).values({
    name: OWNER.name, email: OWNER.email,
    password: hashedPassword, emailVerified: new Date("2026-05-31"),
  }).returning()
  await db.insert(schema.workspaceMembers).values({
    workspaceId: workspace.id, userId: owner.id, role: "primary_owner",
  })
  console.log("  ✓ Elena Vasquez (primary_owner)")

  // Elena's main sessions (read-only, business hours UTC)
  const elenaMainSessions = [
    { s: "2026-06-01 16:00", e: "2026-06-01 19:00", d: 10800, p: "brightpath-website", c: "code reviewing" },
    { s: "2026-06-01 19:30", e: "2026-06-01 21:30", d: 7200,  p: "brightpath-website", c: "code reviewing" },
    { s: "2026-06-02 16:00", e: "2026-06-02 19:00", d: 10800, p: "nova-webapp",        c: "debugging" },
    { s: "2026-06-02 19:30", e: "2026-06-02 21:00", d: 5400,  p: "nova-webapp",        c: "debugging" },
    { s: "2026-06-03 16:00", e: "2026-06-03 19:00", d: 10800, p: "brightpath-website", c: "code reviewing" },
    { s: "2026-06-03 19:30", e: "2026-06-03 21:00", d: 5400,  p: "brightpath-website", c: "code reviewing" },
    { s: "2026-06-04 16:00", e: "2026-06-04 18:00", d: 7200,  p: "nova-webapp",        c: "debugging" },
    { s: "2026-06-04 18:30", e: "2026-06-04 20:00", d: 5400,  p: "nova-webapp",        c: "debugging" },
    { s: "2026-06-05 16:00", e: "2026-06-05 18:30", d: 9000,  p: "brightpath-website", c: "code reviewing" },
  ]
  for (const es of elenaMainSessions) {
    await db.insert(schema.codingSessions).values({
      userId: owner.id, workspaceId: workspace.id,
      project: es.p, language: "TypeScript",
      durationSeconds: es.d, source: "ide",
      category: es.c, isWrite: false,
      startedAt: new Date(es.s), endedAt: new Date(es.e),
    })
  }
  console.log("  ✓ Elena's 9 main sessions inserted")

  // Elena's micro-sessions (quick drive-by reviews)
  const elenaMicroSessions = [
    { s: "2026-06-01 18:15", e: "2026-06-01 18:22", d: 420,  p: "brightpath-website", c: "debugging" },
    { s: "2026-06-02 17:05", e: "2026-06-02 17:12", d: 420,  p: "nova-webapp",        c: "debugging" },
    { s: "2026-06-04 16:20", e: "2026-06-04 16:28", d: 480,  p: "nova-webapp",        c: "code reviewing" },
  ]
  for (const es of elenaMicroSessions) {
    await db.insert(schema.codingSessions).values({
      userId: owner.id, workspaceId: workspace.id,
      project: es.p, language: "TypeScript",
      durationSeconds: es.d, source: "ide",
      category: es.c, isWrite: false,
      startedAt: new Date(es.s), endedAt: new Date(es.e),
    })
  }

  // Elena's off-hours session (weekend review)
  const elenaOffSessions = [
    { s: "2026-06-06 16:00", e: "2026-06-06 17:30", d: 5400, p: "brightpath-website", c: "code reviewing" },
  ]
  for (const es of elenaOffSessions) {
    await db.insert(schema.codingSessions).values({
      userId: owner.id, workspaceId: workspace.id,
      project: es.p, language: "TypeScript",
      durationSeconds: es.d, source: "ide",
      category: es.c, isWrite: false,
      startedAt: new Date(es.s), endedAt: new Date(es.e),
    })
  }
  console.log("  ✓ Elena's 3 micro + 1 off-hours sessions inserted")

  // ── Create 4 developers with their sessions ──────────────────────────────
  console.log("→ Creating 4 developers and generating sessions...")
  let totalSessions = 0

  for (let i = 0; i < DEVELOPERS.length; i++) {
    const dev = DEVELOPERS[i]
    const { project, language } = getProjectForDev(i)

    const [user] = await db.insert(schema.users).values({
      name: dev.name, email: dev.email,
      password: hashedPassword, emailVerified: new Date("2026-05-31"),
    }).returning()

    await db.insert(schema.workspaceMembers).values({
      workspaceId: workspace.id, userId: user.id, role: "developer",
    })

    // Main sessions (85-90% of tracked time)
    const sessions = generateSessions(user.id, workspace.id, dev.weeklyHours, project, language, true)
    for (const s of sessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += sessions.length

    // Micro-sessions (9-13 quick context-switches)
    const microCount = 9 + Math.floor(Math.random() * 5)
    const microSessions = generateMicroSessions(user.id, workspace.id, project, language, true, microCount)
    for (const s of microSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += microSessions.length

    // Off-hours sessions (1-2 night/weekend sessions)
    const offCount = 1 + Math.floor(Math.random() * 2)
    const offSessions = generateOffHoursSessions(user.id, workspace.id, project, language, true, offCount)
    for (const s of offSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += offSessions.length
  }
  console.log(`  ✓ 4 developers created — ${totalSessions} sessions generated`)

  // ── Add today's sessions for Active Devs Today ───────────────────────────
  console.log("→ Adding today's sessions for Active Devs Today...")
  const today = new Date("2026-06-01")

  for (const dev of DEVELOPERS) {
    const [user] = await db.select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, dev.email))
      .limit(1)
    if (!user) continue

    const { project, language } = getProjectForDev(DEVELOPERS.indexOf(dev))
    const startHour = 16 + Math.floor(Math.random() * 4) // 16-19 UTC
    const startDate = new Date(today)
    startDate.setUTCHours(startHour, 0, 0, 0)
    const duration = 5400 + Math.floor(Math.random() * 9000) // 1.5-4h
    const endDate = new Date(startDate.getTime() + duration * 1000)

    await db.insert(schema.codingSessions).values({
      userId: user.id, workspaceId: workspace.id,
      project, language, durationSeconds: duration,
      source: "ide", category: "coding", isWrite: true,
      startedAt: startDate, endedAt: endDate,
    })
    totalSessions++
  }
  console.log("  ✓ Today's sessions added for 4 developers")

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("")
  console.log("╔══════════════════════════════════════════════════════════════╗")
  console.log("║                    SEED COMPLETE                            ║")
  console.log("╚══════════════════════════════════════════════════════════════╝")
  console.log("")
  console.log(`  Workspace : Foxlight Studio (Basic plan)`)
  console.log(`  Owner     : Elena Vasquez (primary_owner, no code writes)`)
  console.log(`  Developers: 4`)
  console.log(`  Password  : Demo@123`)
  console.log("")
  console.log("  Login at http://localhost:3000")
  console.log("")
}

main().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
