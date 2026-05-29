/**
 * Scale Tier — Demo Seed Script
 *
 * Seeds "Crestline Digital" workspace with 38 developers + 1 owner,
 * coding sessions for all developers across 4 projects.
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

// ── 38 developers (James is the owner, not in this list) ─────────────────────
const DEVELOPERS: Array<{ name: string; email: string; weeklyHours: number }> = [
  { name: "Emma Mitchell",     email: "emma.mitchell@crestlinedigital.com",      weeklyHours: 31.0 },
  { name: "Marcus Cole",       email: "marcus.cole@crestlinedigital.com",       weeklyHours: 28.5 },
  { name: "Sofia Reyes",       email: "sofia.reyes@crestlinedigital.com",       weeklyHours: 33.0 },
  { name: "Daniel Park",       email: "daniel.park@crestlinedigital.com",       weeklyHours: 29.5 },
  { name: "Aisha Okonkwo",     email: "aisha.okonkwo@crestlinedigital.com",     weeklyHours: 32.0 },
  { name: "Tom Hargreaves",    email: "tom.hargreaves@crestlinedigital.com",    weeklyHours: 27.0 },
  { name: "Mei Lin",           email: "mei.lin@crestlinedigital.com",           weeklyHours: 30.5 },
  { name: "Rohan Sharma",      email: "rohan.sharma@crestlinedigital.com",      weeklyHours: 26.5 },
  { name: "Elena Kovac",       email: "elena.kovac@crestlinedigital.com",       weeklyHours: 24.0 },
  { name: "Chris Oduya",       email: "chris.oduya@crestlinedigital.com",       weeklyHours: 28.0 },
  { name: "Laura Simmons",     email: "laura.simmons@crestlinedigital.com",     weeklyHours: 31.5 },
  { name: "Tariq Hassan",      email: "tariq.hassan@crestlinedigital.com",      weeklyHours: 25.5 },
  { name: "Nina Petrov",       email: "nina.petrov@crestlinedigital.com",       weeklyHours: 23.5 },
  { name: "Ben Cartwright",    email: "ben.cartwright@crestlinedigital.com",    weeklyHours: 30.0 },
  { name: "Yuki Tanaka",       email: "yuki.tanaka@crestlinedigital.com",       weeklyHours: 27.5 },
  { name: "Amara Diallo",      email: "amara.diallo@crestlinedigital.com",      weeklyHours: 29.0 },
  { name: "Oliver Webb",       email: "oliver.webb@crestlinedigital.com",       weeklyHours: 22.0 },
  { name: "Zara Ahmed",        email: "zara.ahmed@crestlinedigital.com",        weeklyHours: 26.0 },
  { name: "Luke Brennan",      email: "luke.brennan@crestlinedigital.com",      weeklyHours: 32.5 },
  { name: "Fatima Al-Rashid",  email: "fatima.al-rashid@crestlinedigital.com",  weeklyHours: 24.5 },
  { name: "Ryan O'Brien",      email: "ryan.obrien@crestlinedigital.com",       weeklyHours: 21.5 },
  { name: "Kavya Menon",       email: "kavya.menon@crestlinedigital.com",       weeklyHours: 31.0 },
  { name: "David Osei",        email: "david.osei@crestlinedigital.com",        weeklyHours: 25.0 },
  { name: "Hannah Strauss",    email: "hannah.strauss@crestlinedigital.com",    weeklyHours: 29.5 },
  { name: "Jaden Brooks",      email: "jaden.brooks@crestlinedigital.com",      weeklyHours: 23.5 },
  { name: "Lena Fischer",      email: "lena.fischer@crestlinedigital.com",      weeklyHours: 22.0 },
  { name: "Carlos Mendez",     email: "carlos.mendez@crestlinedigital.com",     weeklyHours: 30.0 },
  { name: "Isla MacPherson",   email: "isla.macpherson@crestlinedigital.com",   weeklyHours: 26.5 },
  { name: "Theo Williams",     email: "theo.williams@crestlinedigital.com",     weeklyHours: 28.0 },
  { name: "Anjali Patel",      email: "anjali.patel@crestlinedigital.com",      weeklyHours: 24.0 },
  { name: "Sam Nguyen",        email: "sam.nguyen@crestlinedigital.com",        weeklyHours: 21.0 },
  { name: "Grace O'Connor",    email: "grace.oconnor@crestlinedigital.com",     weeklyHours: 25.5 },
  { name: "Felix Bauer",       email: "felix.bauer@crestlinedigital.com",       weeklyHours: 29.0 },
  { name: "Nadia Volkov",      email: "nadia.volkov@crestlinedigital.com",      weeklyHours: 16.5 },
  { name: "Jordan Ellis",      email: "jordan.ellis@crestlinedigital.com",      weeklyHours: 14.0 },
  { name: "Kofi Asante",       email: "kofi.asante@crestlinedigital.com",       weeklyHours: 15.5 },
  { name: "Mia Thornton",      email: "mia.thornton@crestlinedigital.com",      weeklyHours: 12.5 },
  { name: "Alexander Chen",    email: "alexander.chen@crestlinedigital.com",    weeklyHours: 20.0 },
]

const OWNER = { name: "James Whitfield", email: "james.whitfield@crestlinedigital.com" }

// ── Project teams by index range (12 + 10 + 8 + 8 = 38) ─────────────────────
const CO_OWNER_INDICES = new Set([0, 1]) // Emma Mitchell, Marcus Cole

const PROJECT_TEAMS: Array<{ project: string; start: number; count: number; language: string }> = [
  { project: "meridian-ecommerce",  start: 0,  count: 12, language: "TypeScript" },
  { project: "halcyon-dashboard",   start: 12, count: 10, language: "TypeScript" },
  { project: "orion-api-migration", start: 22, count: 8,  language: "Python"     },
  { project: "vantage-mobile",      start: 30, count: 8,  language: "TypeScript" },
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

/** Generate sessions spread across May 19-25, totalling weeklyHours. */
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
  const numSessions = Math.max(3, Math.min(8, Math.round(weeklyHours / 4.5)))

  const baseSeconds = Math.floor(totalSeconds / numSessions)
  const sessionSeconds: number[] = []
  let remaining = totalSeconds
  for (let i = 0; i < numSessions; i++) {
    if (i === numSessions - 1) {
      sessionSeconds.push(remaining)
    } else {
      const variance = Math.floor(baseSeconds * (0.75 + Math.random() * 0.5))
      const maxAllowed = remaining - (numSessions - i - 1) * 1800
      sessionSeconds.push(Math.min(variance, maxAllowed))
      remaining -= sessionSeconds[sessionSeconds.length - 1]
    }
  }

  const weekStart = new Date("2026-05-19T00:00:00Z")
  const usedDays = new Set<number>()

  for (let i = 0; i < numSessions; i++) {
    const secs = sessionSeconds[i]
    if (secs < 1800) continue

    let dayOffset: number
    if (i < 6) {
      let attempts = 0
      do {
        dayOffset = Math.floor(Math.random() * 6)
        attempts++
      } while (usedDays.has(dayOffset) && attempts < 20)
      usedDays.add(dayOffset)
    } else {
      dayOffset = Math.floor(Math.random() * 5)
    }

    const hour = 7 + Math.floor(Math.random() * 8)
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
    password: hashedPassword, emailVerified: new Date("2026-05-18"),
  }).returning()
  await db.insert(schema.workspaceMembers).values({
    workspaceId: workspace.id, userId: owner.id, role: "primary_owner",
  })
  console.log("  ✓ James Whitfield (primary_owner)")

  // James's 5 sessions from the seed data
  const jamesSessions = [
    { s: "2026-05-19 09:02", e: "2026-05-19 16:32", d: 27000, p: "meridian-ecommerce", c: "coding" },
    { s: "2026-05-20 09:15", e: "2026-05-20 15:45", d: 23400, p: "meridian-ecommerce", c: "debugging" },
    { s: "2026-05-21 09:00", e: "2026-05-21 16:00", d: 25200, p: "halcyon-dashboard", c: "coding" },
    { s: "2026-05-22 09:30", e: "2026-05-22 15:54", d: 23040, p: "halcyon-dashboard", c: "code reviewing" },
    { s: "2026-05-23 09:10", e: "2026-05-23 16:10", d: 25200, p: "meridian-ecommerce", c: "debugging" },
  ]
  for (const js of jamesSessions) {
    await db.insert(schema.codingSessions).values({
      userId: owner.id, workspaceId: workspace.id,
      project: js.p, language: "TypeScript",
      durationSeconds: js.d, source: "ide",
      category: js.c, isWrite: false,
      startedAt: new Date(js.s), endedAt: new Date(js.e),
    })
  }
  console.log("  ✓ James's 5 sessions inserted")

  // ── Create 38 developers with their sessions ──────────────────────────────
  console.log("→ Creating 38 developers and generating sessions...")
  let totalSessions = 0

  for (let i = 0; i < DEVELOPERS.length; i++) {
    const dev = DEVELOPERS[i]
    const { project, language } = getProjectForDev(i)
    const isCoOwner = CO_OWNER_INDICES.has(i)
    const role = isCoOwner ? "co_owner" : "developer"

    const [user] = await db.insert(schema.users).values({
      name: dev.name, email: dev.email,
      password: hashedPassword, emailVerified: new Date("2026-05-18"),
    }).returning()

    await db.insert(schema.workspaceMembers).values({
      workspaceId: workspace.id, userId: user.id, role,
    })

    const sessions = generateSessions(user.id, workspace.id, dev.weeklyHours, project, language, !isCoOwner)
    for (const s of sessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += sessions.length
  }
  console.log(`  ✓ 38 developers created — ${totalSessions} sessions generated`)

  // ── Add today's sessions for Active Devs Today ───────────────────────────
  console.log("→ Adding today's sessions for Active Devs Today...")
  const today = new Date("2026-05-28")
  const recentIndices = [0, 3, 7, 11, 15, 19, 24, 28, 32, 35]

  for (const idx of recentIndices) {
    const dev = DEVELOPERS[idx]
    const [user] = await db.select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, dev.email))
      .limit(1)
    if (!user) continue

    const isCoOwner = CO_OWNER_INDICES.has(idx)
    const { project, language } = getProjectForDev(idx)
    const startHour = 8 + Math.floor(Math.random() * 5)
    const startDate = new Date(today)
    startDate.setUTCHours(startHour, 0, 0, 0)
    const duration = 5400 + Math.floor(Math.random() * 9000) // 1.5-4h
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
