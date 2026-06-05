/**
 * Growth Tier — Demo Seed Script
 *
 * Seeds "Wavelength Labs" workspace with 1 owner + 1 co-owner + 18 developers,
 * coding sessions across 3 projects.
 *
 * Session design (US business hours in UTC):
 *   - Main sessions:  16-20 UTC (9am-1pm PST, 12pm-4pm EST), weekdays only
 *   - Micro-sessions:  4-7/dev (180-900s), 16-18 UTC, weekdays
 *   - Off-hours:       1-2/dev (30min-1h40m), weekends or early/late weekday
 *
 * Usage: node --import ./scripts/test-loader.js --experimental-strip-types scripts/seed-growth.ts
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

  // ── 18 developers (Claire is owner, David is co-owner, not in this list) ────────
const DEVELOPERS: Array<{ name: string; email: string; weeklyHours: number }> = [
  { name: "Rin Yamamoto",       email: "rin@wavelengthlabs.com",       weeklyHours: 32.5 },
  { name: "Lucas Ferreira",     email: "lucas@wavelengthlabs.com",     weeklyHours: 31.0 },
  { name: "Chloe Okafor",       email: "chloe@wavelengthlabs.com",     weeklyHours: 30.0 },
  { name: "Stefan Volkov",      email: "stefan@wavelengthlabs.com",    weeklyHours: 31.5 },
  { name: "Amelia Grant",       email: "amelia@wavelengthlabs.com",    weeklyHours: 29.5 },
  { name: "Kwame Asiedu",       email: "kwame@wavelengthlabs.com",     weeklyHours: 30.5 },
  { name: "Ingrid Svensson",    email: "ingrid@wavelengthlabs.com",    weeklyHours: 28.5 },
  { name: "Nikhil Bhatia",      email: "nikhil@wavelengthlabs.com",    weeklyHours: 32.0 },
  { name: "Camille Rousseau",   email: "camille@wavelengthlabs.com",   weeklyHours: 29.0 },
  { name: "Darius Washington",  email: "darius@wavelengthlabs.com",    weeklyHours: 31.0 },
  { name: "Yuna Park",          email: "yuna@wavelengthlabs.com",      weeklyHours: 30.0 },
  { name: "Marco Esposito",     email: "marco@wavelengthlabs.com",     weeklyHours: 28.0 },
  { name: "Aaliyah Turner",     email: "aaliyah@wavelengthlabs.com",   weeklyHours: 29.5 },
  { name: "Hamid Tehrani",      email: "hamid@wavelengthlabs.com",     weeklyHours: 30.5 },
  { name: "Bea Hollis",         email: "bea@wavelengthlabs.com",       weeklyHours: 28.0 },
  { name: "Soren Eriksen",      email: "soren@wavelengthlabs.com",     weeklyHours: 26.5 },
  { name: "Lila Osei",          email: "lila@wavelengthlabs.com",      weeklyHours: 25.0 },
  { name: "Ravi Gupta",         email: "ravi@wavelengthlabs.com",      weeklyHours: 24.5 },
]

const OWNER = { name: "Claire Anderson", email: "claire@wavelengthlabs.com" }
const CO_OWNER = { name: "David Chen", email: "david@wavelengthlabs.com" }

// ── Project teams by index (8 + 6 + 4 = 18) ───────────────────────────────
const PROJECT_TEAMS: Array<{ project: string; start: number; count: number; language: string }> = [
  { project: "solara-platform", start: 0,  count: 8, language: "TypeScript" },
  { project: "greenfield-crm",  start: 8,  count: 6, language: "TypeScript" },
  { project: "beacon-api",      start: 14, count: 4, language: "Python"     },
]

function getProjectForDev(index: number): { project: string; language: string } {
  for (const t of PROJECT_TEAMS) {
    if (index >= t.start && index < t.start + t.count) {
      return { project: t.project, language: t.language }
    }
  }
  return { project: "solara-platform", language: "TypeScript" }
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

    const hour = 16 + Math.floor(Math.random() * 4) // 16-19 UTC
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
    const secs = 180 + Math.floor(Math.random() * 720) // 3-15 min
    const dayOffset = Math.floor(Math.random() * 5)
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
 * Generate off-hours sessions (weekend or outside 9-5).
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
    const secs = 1800 + Math.floor(Math.random() * 4200) // 30min-1h40m
    const isWeekend = Math.random() < 0.6
    let dayOffset: number
    let hour: number

    if (isWeekend) {
      dayOffset = 5 + Math.floor(Math.random() * 2)
      hour = 10 + Math.floor(Math.random() * 10)
    } else {
      dayOffset = Math.floor(Math.random() * 5)
      hour = Math.random() < 0.5
        ? Math.floor(Math.random() * 8)
        : 21 + Math.floor(Math.random() * 2)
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
    .where(eq(schema.workspaces.slug, "wavelength-labs"))
    .limit(1)
  if (existing.length > 0) {
    console.log("→ Wavelength Labs already seeded, skipping.")
    return
  }

  const hashedPassword = await bcrypt.hash(PASSWORD, SALT_ROUNDS)

  // ── Create workspace ──────────────────────────────────────────────────────
  console.log("→ Creating workspace: Wavelength Labs...")
  const inviteToken = randomBytes(16).toString("hex")
  const [workspace] = await db.insert(schema.workspaces).values({
    name: "Wavelength Labs",
    slug: "wavelength-labs",
    plan: "growth",
    inviteToken,
    subscriptionStatus: "active",
  }).returning()
  if (!workspace?.id) { console.error("Failed to create workspace"); process.exit(1) }
  console.log(`  ✓ Workspace: ${workspace.id}`)

  // ── Create owner (Claire Anderson) ─────────────────────────────────────────────
  console.log("→ Creating owner: Claire Anderson...")
  const [owner] = await db.insert(schema.users).values({
    name: OWNER.name, email: OWNER.email,
    password: hashedPassword, emailVerified: new Date("2026-05-31"),
  }).returning()
  await db.insert(schema.workspaceMembers).values({
    workspaceId: workspace.id, userId: owner.id, role: "primary_owner",
  })
  console.log("  ✓ Claire Anderson (primary_owner)")

  // Claire's main sessions (read-only, business hours UTC)
  const claireMainSessions = [
    { s: "2026-06-01 16:00", e: "2026-06-01 19:00", d: 10800, p: "solara-platform", c: "code reviewing" },
    { s: "2026-06-01 19:30", e: "2026-06-01 21:30", d: 7200,  p: "solara-platform", c: "code reviewing" },
    { s: "2026-06-02 16:00", e: "2026-06-02 19:00", d: 10800, p: "solara-platform", c: "debugging" },
    { s: "2026-06-02 19:30", e: "2026-06-02 21:30", d: 7200,  p: "greenfield-crm",  c: "code reviewing" },
    { s: "2026-06-03 16:00", e: "2026-06-03 19:00", d: 10800, p: "greenfield-crm",  c: "code reviewing" },
    { s: "2026-06-03 19:30", e: "2026-06-03 21:30", d: 7200,  p: "greenfield-crm",  c: "debugging" },
    { s: "2026-06-04 16:00", e: "2026-06-04 18:00", d: 7200,  p: "solara-platform", c: "code reviewing" },
    { s: "2026-06-04 18:30", e: "2026-06-04 20:00", d: 5400,  p: "beacon-api",      c: "code reviewing" },
    { s: "2026-06-05 16:00", e: "2026-06-05 19:00", d: 10800, p: "solara-platform", c: "debugging" },
  ]
  for (const ms of claireMainSessions) {
    await db.insert(schema.codingSessions).values({
      userId: owner.id, workspaceId: workspace.id,
      project: ms.p, language: "TypeScript",
      durationSeconds: ms.d, source: "ide",
      category: ms.c, isWrite: false,
      startedAt: new Date(ms.s), endedAt: new Date(ms.e),
    })
  }

  // Claire's off-hours session (weekend)
  const claireExtraSessions = [
    { s: "2026-06-02 17:15", e: "2026-06-02 17:21", d: 360,  p: "solara-platform", c: "debugging" },
    { s: "2026-06-03 17:05", e: "2026-06-03 17:11", d: 360,  p: "greenfield-crm",  c: "debugging" },
    { s: "2026-06-06 16:00", e: "2026-06-06 17:30", d: 5400, p: "solara-platform", c: "code reviewing" },
  ]
  for (const ms of claireExtraSessions) {
    await db.insert(schema.codingSessions).values({
      userId: owner.id, workspaceId: workspace.id,
      project: ms.p, language: "TypeScript",
      durationSeconds: ms.d, source: "ide",
      category: ms.c, isWrite: false,
      startedAt: new Date(ms.s), endedAt: new Date(ms.e),
    })
  }
  console.log("  ✓ Claire's 9 main + 3 extra sessions inserted")

  // ── Create co-owner (David Chen) ──────────────────────────────────────────
  console.log("→ Creating co-owner: David Chen...")
  const [coOwner] = await db.insert(schema.users).values({
    name: CO_OWNER.name, email: CO_OWNER.email,
    password: hashedPassword, emailVerified: new Date("2026-05-31"),
  }).returning()
  await db.insert(schema.workspaceMembers).values({
    workspaceId: workspace.id, userId: coOwner.id, role: "co_owner",
  })
  console.log("  ✓ David Chen (co_owner)")

  // David's main sessions (read-only, business hours UTC)
  const davidMainSessions = [
    { s: "2026-06-01 16:00", e: "2026-06-01 19:00", d: 10800, p: "solara-platform", c: "code reviewing" },
    { s: "2026-06-01 19:30", e: "2026-06-01 21:30", d: 7200,  p: "solara-platform", c: "debugging" },
    { s: "2026-06-02 16:00", e: "2026-06-02 19:00", d: 10800, p: "greenfield-crm",  c: "code reviewing" },
    { s: "2026-06-02 19:30", e: "2026-06-02 21:30", d: 7200,  p: "greenfield-crm",  c: "code reviewing" },
    { s: "2026-06-03 16:00", e: "2026-06-03 18:30", d: 9000,  p: "beacon-api",      c: "debugging" },
    { s: "2026-06-03 19:00", e: "2026-06-03 21:30", d: 9000,  p: "beacon-api",      c: "debugging" },
    { s: "2026-06-04 16:00", e: "2026-06-04 18:00", d: 7200,  p: "solara-platform", c: "code reviewing" },
    { s: "2026-06-04 18:30", e: "2026-06-04 20:30", d: 7200,  p: "solara-platform", c: "code reviewing" },
    { s: "2026-06-05 16:00", e: "2026-06-05 18:30", d: 9000,  p: "greenfield-crm",  c: "code reviewing" },
  ]
  for (const ds of davidMainSessions) {
    await db.insert(schema.codingSessions).values({
      userId: coOwner.id, workspaceId: workspace.id,
      project: ds.p, language: "TypeScript",
      durationSeconds: ds.d, source: "ide",
      category: ds.c, isWrite: false,
      startedAt: new Date(ds.s), endedAt: new Date(ds.e),
    })
  }

  // David's micro + off-hours sessions
  const davidExtraSessions = [
    { s: "2026-06-01 18:15", e: "2026-06-01 18:22", d: 420,  p: "solara-platform", c: "debugging" },
    { s: "2026-06-05 17:05", e: "2026-06-05 17:12", d: 420,  p: "greenfield-crm",  c: "debugging" },
    { s: "2026-06-07 10:00", e: "2026-06-07 11:30", d: 5400, p: "greenfield-crm",  c: "code reviewing" },
  ]
  for (const ds of davidExtraSessions) {
    await db.insert(schema.codingSessions).values({
      userId: coOwner.id, workspaceId: workspace.id,
      project: ds.p, language: "TypeScript",
      durationSeconds: ds.d, source: "ide",
      category: ds.c, isWrite: false,
      startedAt: new Date(ds.s), endedAt: new Date(ds.e),
    })
  }
  console.log("  ✓ David's 9 main + 3 extra sessions inserted")

  // ── Create 18 developers with their sessions ─────────────────────────────
  console.log("→ Creating 18 developers and generating sessions...")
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

    const sessions = generateSessions(user.id, workspace.id, dev.weeklyHours, project, language, true)
    for (const s of sessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += sessions.length

    const microCount = 4 + Math.floor(Math.random() * 4)
    const microSessions = generateMicroSessions(user.id, workspace.id, project, language, true, microCount)
    for (const s of microSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += microSessions.length

    const offCount = 1 + Math.floor(Math.random() * 2)
    const offSessions = generateOffHoursSessions(user.id, workspace.id, project, language, true, offCount)
    for (const s of offSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += offSessions.length
  }
  console.log(`  ✓ 18 developers created — ${totalSessions} sessions generated`)

  // ── Add today's sessions for Active Devs Today ───────────────────────────
  console.log("→ Adding today's sessions for Active Devs Today...")
  const today = new Date("2026-06-01")
  const recentIndices = [0, 3, 7, 11, 15]

  for (const idx of recentIndices) {
    const dev = DEVELOPERS[idx]
    const [user] = await db.select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, dev.email))
      .limit(1)
    if (!user) continue

    const { project, language } = getProjectForDev(idx)
    const startHour = 16 + Math.floor(Math.random() * 4) // 16-19 UTC
    const startDate = new Date(today)
    startDate.setUTCHours(startHour, 0, 0, 0)
    const duration = 5400 + Math.floor(Math.random() * 9000)
    const endDate = new Date(startDate.getTime() + duration * 1000)

    await db.insert(schema.codingSessions).values({
      userId: user.id, workspaceId: workspace.id,
      project, language, durationSeconds: duration,
      source: "ide", category: "coding", isWrite: true,
      startedAt: startDate, endedAt: endDate,
    })
    totalSessions++
  }
  console.log("  ✓ Today's sessions added for 5 developers")

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("")
  console.log("╔══════════════════════════════════════════════════════════════╗")
  console.log("║                    SEED COMPLETE                            ║")
  console.log("╚══════════════════════════════════════════════════════════════╝")
  console.log("")
  console.log(`  Workspace : Wavelength Labs (Growth plan)`)
  console.log(`  Owner     : Claire Anderson (primary_owner, no code writes)`)
  console.log(`  Co-owner  : David Chen (co_owner, no code writes)`)
  console.log(`  Developers: 18`)
  console.log(`  Password  : Demo@123`)
  console.log("")
  console.log("  Login at http://localhost:3000")
  console.log("")
}

main().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
