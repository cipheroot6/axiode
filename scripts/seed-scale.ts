/**
 * Scale Tier — Demo Seed Script
 *
 * Seeds "Crestline Digital" workspace with 1 owner + 2 co-owners + 36 developers,
 * coding sessions across 4 projects.
 *
 * Session design (US business hours in UTC):
 *   - Main sessions:  16-20 UTC (9am-1pm PST, 12pm-4pm EST), weekdays only
 *   - Micro-sessions:  6-10/dev (180-780s), 16-18 UTC, weekdays
 *   - Off-hours:       0-2/dev (30min-1h), weekends or early/late weekday
 *
 * Usage: node --import ./scripts/test-loader.js --experimental-strip-types scripts/seed-scale.ts
 */
import { config } from "dotenv"
import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"
import bcrypt from "bcryptjs"
import { randomBytes } from "crypto"
import { eq } from "drizzle-orm"
import * as schema from "../lib/db/schema"

config({ path: ".env.local" })

const PASSWORD = "Demo@123"
const SALT_ROUNDS = 12

// ── 36 developers (James is owner, Emma+Marcus are co-owners, not in this list for main sessions) ──
const DEVELOPERS: Array<{ name: string; email: string; weeklyHours: number }> = [
  { name: "Emma Mitchell",     email: "emma.mitchell@crestlinedigital.com",      weeklyHours: 28.0 },
  { name: "Marcus Cole",       email: "marcus.cole@crestlinedigital.com",       weeklyHours: 26.5 },
  { name: "Sofia Reyes",       email: "sofia.reyes@crestlinedigital.com",       weeklyHours: 33.0 },
  { name: "Daniel Park",       email: "daniel.park@crestlinedigital.com",       weeklyHours: 31.5 },
  { name: "Aisha Okonkwo",     email: "aisha.okonkwo@crestlinedigital.com",     weeklyHours: 32.0 },
  { name: "Tom Hargreaves",    email: "tom.hargreaves@crestlinedigital.com",    weeklyHours: 30.5 },
  { name: "Mei Lin",           email: "mei.lin@crestlinedigital.com",           weeklyHours: 31.0 },
  { name: "Rohan Sharma",      email: "rohan.sharma@crestlinedigital.com",      weeklyHours: 30.0 },
  { name: "Elena Kovac",       email: "elena.kovac@crestlinedigital.com",       weeklyHours: 28.5 },
  { name: "Chris Oduya",       email: "chris.oduya@crestlinedigital.com",       weeklyHours: 29.5 },
  { name: "Laura Simmons",     email: "laura.simmons@crestlinedigital.com",     weeklyHours: 32.5 },
  { name: "Tariq Hassan",      email: "tariq.hassan@crestlinedigital.com",      weeklyHours: 29.0 },
  { name: "Nina Petrov",       email: "nina.petrov@crestlinedigital.com",       weeklyHours: 27.5 },
  { name: "Ben Cartwright",    email: "ben.cartwright@crestlinedigital.com",    weeklyHours: 31.5 },
  { name: "Yuki Tanaka",       email: "yuki.tanaka@crestlinedigital.com",       weeklyHours: 30.0 },
  { name: "Amara Diallo",      email: "amara.diallo@crestlinedigital.com",      weeklyHours: 29.0 },
  { name: "Oliver Webb",       email: "oliver.webb@crestlinedigital.com",       weeklyHours: 27.0 },
  { name: "Zara Ahmed",        email: "zara.ahmed@crestlinedigital.com",        weeklyHours: 28.0 },
  { name: "Luke Brennan",      email: "luke.brennan@crestlinedigital.com",      weeklyHours: 33.0 },
  { name: "Fatima Al-Rashid",  email: "fatima.al-rashid@crestlinedigital.com",  weeklyHours: 29.5 },
  { name: "Ryan O'Brien",      email: "ryan.obrien@crestlinedigital.com",       weeklyHours: 26.5 },
  { name: "Kavya Menon",       email: "kavya.menon@crestlinedigital.com",       weeklyHours: 32.0 },
  { name: "David Osei",        email: "david.osei@crestlinedigital.com",        weeklyHours: 28.5 },
  { name: "Hannah Strauss",    email: "hannah.strauss@crestlinedigital.com",    weeklyHours: 31.0 },
  { name: "Jaden Brooks",      email: "jaden.brooks@crestlinedigital.com",      weeklyHours: 27.5 },
  { name: "Lena Fischer",      email: "lena.fischer@crestlinedigital.com",      weeklyHours: 26.0 },
  { name: "Carlos Mendez",     email: "carlos.mendez@crestlinedigital.com",     weeklyHours: 30.5 },
  { name: "Isla MacPherson",   email: "isla.macpherson@crestlinedigital.com",   weeklyHours: 29.0 },
  { name: "Theo Williams",     email: "theo.williams@crestlinedigital.com",     weeklyHours: 28.0 },
  { name: "Anjali Patel",      email: "anjali.patel@crestlinedigital.com",      weeklyHours: 27.0 },
  { name: "Sam Nguyen",        email: "sam.nguyen@crestlinedigital.com",        weeklyHours: 25.5 },
  { name: "Grace O'Connor",    email: "grace.oconnor@crestlinedigital.com",     weeklyHours: 29.5 },
  { name: "Felix Bauer",       email: "felix.bauer@crestlinedigital.com",       weeklyHours: 30.0 },
  { name: "Nadia Volkov",      email: "nadia.volkov@crestlinedigital.com",      weeklyHours: 22.5 },
  { name: "Jordan Ellis",      email: "jordan.ellis@crestlinedigital.com",      weeklyHours: 21.0 },
  { name: "Kofi Asante",       email: "kofi.asante@crestlinedigital.com",       weeklyHours: 20.5 },
]

const OWNER = { name: "James Whitfield", email: "james.whitfield@crestlinedigital.com" }

// Co-owners are Emma Mitchell (index 0) and Marcus Cole (index 1)
const CO_OWNER_INDICES = new Set([0, 1])

// ── Project teams by index range (12 + 10 + 8 + 6 = 36) ─────────────────────
const PROJECT_TEAMS: Array<{ project: string; start: number; count: number; language: string }> = [
  { project: "meridian-ecommerce",  start: 0,  count: 12, language: "TypeScript" },
  { project: "halcyon-dashboard",   start: 12, count: 10, language: "TypeScript" },
  { project: "orion-api-migration", start: 22, count: 8,  language: "Python"     },
  { project: "vantage-mobile",      start: 30, count: 6,  language: "TypeScript" },
]

function getProjectForDev(index: number): { project: string; language: string } {
  for (const t of PROJECT_TEAMS) {
    if (index >= t.start && index < t.start + t.count) {
      return { project: t.project, language: t.language }
    }
  }
  return { project: "meridian-ecommerce", language: "TypeScript" }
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
    const secs = 180 + Math.floor(Math.random() * 600) // 3-13 min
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
    const secs = 1800 + Math.floor(Math.random() * 1800) // 30min-1h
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

  const connection = neon(dbUrl)
  const db = drizzle(connection, { schema })

  // Clean all tables (in dependency order)
  console.log("→ Cleaning database...")
  await db.delete(schema.codingSessions)
  await db.delete(schema.workspaceInvites)
  await db.delete(schema.workspaceMembers)
  await db.delete(schema.githubEvents)
  await db.delete(schema.githubConnections)
  await db.delete(schema.apiKeys)
  await db.delete(schema.accounts)
  await db.delete(schema.sessions)
  await db.delete(schema.verificationTokens)
  await db.delete(schema.workspaces)
  await db.delete(schema.users)
  console.log("✓ Cleaned all tables")

  const hashedPassword = await bcrypt.hash(PASSWORD, SALT_ROUNDS)

  // ── Create workspace ──────────────────────────────────────────────────────
  console.log("→ Creating workspace: Crestline Digital...")
  const inviteToken = randomBytes(16).toString("hex")
  const [workspace] = await db.insert(schema.workspaces).values({
    name: "Crestline Digital",
    slug: "crestline-digital",
    plan: "scale",
    inviteToken,
    subscriptionStatus: "active",
  }).returning()
  if (!workspace?.id) { console.error("Failed to create workspace"); process.exit(1) }
  console.log(`  ✓ Workspace: ${workspace.id}`)

  // ── Create owner (James Whitfield) ────────────────────────────────────────
  console.log("→ Creating owner: James Whitfield...")
  const [owner] = await db.insert(schema.users).values({
    name: OWNER.name, email: OWNER.email,
    password: hashedPassword, emailVerified: new Date("2026-05-31"),
  }).returning()
  await db.insert(schema.workspaceMembers).values({
    workspaceId: workspace.id, userId: owner.id, role: "primary_owner",
  })
  console.log("  ✓ James Whitfield (primary_owner)")

  // James's main sessions (read-only, business hours UTC)
  const jamesMainSessions = [
    { s: "2026-06-01 16:00", e: "2026-06-01 19:00", d: 10800, p: "meridian-ecommerce", c: "code reviewing" },
    { s: "2026-06-01 19:30", e: "2026-06-01 21:30", d: 7200,  p: "meridian-ecommerce", c: "code reviewing" },
    { s: "2026-06-02 16:00", e: "2026-06-02 19:00", d: 10800, p: "meridian-ecommerce", c: "debugging" },
    { s: "2026-06-02 19:30", e: "2026-06-02 21:30", d: 7200,  p: "meridian-ecommerce", c: "code reviewing" },
    { s: "2026-06-03 16:00", e: "2026-06-03 19:00", d: 10800, p: "halcyon-dashboard", c: "code reviewing" },
    { s: "2026-06-03 19:30", e: "2026-06-03 21:30", d: 7200,  p: "halcyon-dashboard", c: "code reviewing" },
    { s: "2026-06-04 16:00", e: "2026-06-04 18:00", d: 7200,  p: "halcyon-dashboard", c: "code reviewing" },
    { s: "2026-06-04 18:30", e: "2026-06-04 20:30", d: 7200,  p: "halcyon-dashboard", c: "debugging" },
    { s: "2026-06-05 16:00", e: "2026-06-05 19:00", d: 10800, p: "meridian-ecommerce", c: "code reviewing" },
    { s: "2026-06-05 19:30", e: "2026-06-05 21:30", d: 7200,  p: "meridian-ecommerce", c: "code reviewing" },
  ]
  for (const js of jamesMainSessions) {
    await db.insert(schema.codingSessions).values({
      userId: owner.id, workspaceId: workspace.id,
      project: js.p, language: "TypeScript",
      durationSeconds: js.d, source: "ide",
      category: js.c, isWrite: false,
      startedAt: new Date(js.s), endedAt: new Date(js.e),
    })
  }

  // James's micro + off-hours sessions
  const jamesExtraSessions = [
    { s: "2026-06-02 17:15", e: "2026-06-02 17:22", d: 420,  p: "meridian-ecommerce", c: "debugging" },
    { s: "2026-06-04 16:05", e: "2026-06-04 16:13", d: 480,  p: "halcyon-dashboard", c: "debugging" },
    { s: "2026-06-05 17:15", e: "2026-06-05 17:22", d: 420,  p: "meridian-ecommerce", c: "debugging" },
    { s: "2026-06-06 16:00", e: "2026-06-06 17:30", d: 5400, p: "halcyon-dashboard", c: "code reviewing" },
  ]
  for (const js of jamesExtraSessions) {
    await db.insert(schema.codingSessions).values({
      userId: owner.id, workspaceId: workspace.id,
      project: js.p, language: "TypeScript",
      durationSeconds: js.d, source: "ide",
      category: js.c, isWrite: false,
      startedAt: new Date(js.s), endedAt: new Date(js.e),
    })
  }
  console.log("  ✓ James's 10 main + 4 extra sessions inserted")

  // ── Create 36 developers (including co-owners Emma + Marcus) ──────────────
  console.log("→ Creating 36 developers and generating sessions...")
  let totalSessions = 0

  for (let i = 0; i < DEVELOPERS.length; i++) {
    const dev = DEVELOPERS[i]
    const { project, language } = getProjectForDev(i)
    const isCoOwner = CO_OWNER_INDICES.has(i)
    const role = isCoOwner ? "co_owner" : "developer"

    const [user] = await db.insert(schema.users).values({
      name: dev.name, email: dev.email,
      password: hashedPassword, emailVerified: new Date("2026-05-31"),
    }).returning()

    await db.insert(schema.workspaceMembers).values({
      workspaceId: workspace.id, userId: user.id, role,
    })

    const sessions = generateSessions(user.id, workspace.id, dev.weeklyHours, project, language, !isCoOwner)
    for (const s of sessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += sessions.length

    const microCount = 6 + Math.floor(Math.random() * 5)
    const microSessions = generateMicroSessions(user.id, workspace.id, project, language, !isCoOwner, microCount)
    for (const s of microSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += microSessions.length

    const offCount = Math.floor(Math.random() * 3) // 0-2
    const offSessions = generateOffHoursSessions(user.id, workspace.id, project, language, !isCoOwner, offCount)
    for (const s of offSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += offSessions.length
  }
  console.log(`  ✓ 36 developers created — ${totalSessions} sessions generated`)

  // ── Add today's sessions for Active Devs Today ───────────────────────────
  console.log("→ Adding today's sessions for Active Devs Today...")
  const today = new Date("2026-06-01")
  const recentIndices = [2, 5, 9, 13, 17, 21, 24, 28, 32, 34]

  for (const idx of recentIndices) {
    const dev = DEVELOPERS[idx]
    const [user] = await db.select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, dev.email))
      .limit(1)
    if (!user) continue

    const isCoOwner = CO_OWNER_INDICES.has(idx)
    const { project, language } = getProjectForDev(idx)
    const startHour = 16 + Math.floor(Math.random() * 4) // 16-19 UTC
    const startDate = new Date(today)
    startDate.setUTCHours(startHour, 0, 0, 0)
    const duration = 5400 + Math.floor(Math.random() * 9000)
    const endDate = new Date(startDate.getTime() + duration * 1000)

    await db.insert(schema.codingSessions).values({
      userId: user.id, workspaceId: workspace.id,
      project, language, durationSeconds: duration,
      source: "ide", category: "coding", isWrite: !isCoOwner,
      startedAt: startDate, endedAt: endDate,
    })
    totalSessions++
  }
  console.log("  ✓ Today's sessions added for 10 developers")

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("")
  console.log("╔══════════════════════════════════════════════════════════════╗")
  console.log("║                    SEED COMPLETE                            ║")
  console.log("╚══════════════════════════════════════════════════════════════╝")
  console.log("")
  console.log(`  Workspace : Crestline Digital (Scale plan)`)
  console.log(`  Owner     : James Whitfield (primary_owner, no code writes)`)
  console.log(`  Co-owners : ${CO_OWNER_INDICES.size} (no code writes)`)
  console.log(`  Developers: ${DEVELOPERS.length - CO_OWNER_INDICES.size}`)
  console.log(`  Total     : ${DEVELOPERS.length + 1} members`)
  console.log(`  Sessions  : ${totalSessions} total`)
  console.log(`  Password  : ${PASSWORD} (all accounts)`)
  console.log("")
  console.log("  ── Project Teams ──")
  for (const t of PROJECT_TEAMS) {
    console.log(`  ${t.project.padEnd(25)} ${t.count} devs  (${t.language})`)
  }
  console.log("")
  console.log("  Login: http://localhost:3000")
}

main().catch((err) => { console.error("Seed failed:", err); process.exit(1) })
