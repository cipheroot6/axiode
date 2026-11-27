/**
 * Basic Tier — Demo Seed Script
 *
 * Seeds "Foxlight Studio" workspace with 1 owner + 5 developers,
 * coding sessions across 2 projects.
 *
 * Usage: node --import ./scripts/test-loader.js --experimental-strip-types scripts/seed-basic.ts
 */
import { config } from "dotenv"
import postgres from "postgres"
import { drizzle } from "drizzle-orm/postgres-js"
import { randomBytes } from "crypto"
import { eq, inArray } from "drizzle-orm"
import * as schema from "../lib/db/schema"
import { hashPassword } from "../lib/auth/password"

config({ path: ".env.local" })

const PASSWORD = "Demo@123"

// ── 5 developers ──
const DEVELOPERS: Array<{ name: string; email: string }> = [
  { name: "Liam O'Connor",   email: "liam.oconnor@foxlightstudio.com" },
  { name: "Maya Patel",      email: "maya.patel@foxlightstudio.com" },
  { name: "Sam Davies",      email: "sam.davies@foxlightstudio.com" },
  { name: "Zoe Wright",      email: "zoe.wright@foxlightstudio.com" },
  { name: "Noah Kim",        email: "noah.kim@foxlightstudio.com" },
]

const OWNER = { name: "Elena Vasquez", email: "elena@foxlightstudio.com" }

// ── Project teams by index ──────────────────────────────────────────────────
const PROJECT_TEAMS: Array<{ project: string; start: number; count: number; language: string }> = [
  { project: "brightpath-website", start: 0, count: 3, language: "TypeScript" },
  { project: "nova-webapp",        start: 3, count: 2, language: "TypeScript" },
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

function partitionExact(total: number, count: number, min: number, max: number): number[] {
  const result = Array(count).fill(min);
  let remaining = total - count * min;
  if (remaining < 0) throw new Error("Total too small");

  // Distribute remaining randomly but safely
  for (let iter = 0; iter < count * 5; iter++) {
    const i = Math.floor(Math.random() * count);
    const add = Math.min(Math.floor(Math.random() * (max - result[i])), remaining);
    result[i] += add;
    remaining -= add;
  }
  
  // Dump the rest
  let i = 0;
  while (remaining > 0) {
    const add = Math.min(max - result[i], remaining);
    if (add > 0) {
      result[i] += add;
      remaining -= add;
    }
    i = (i + 1) % count;
  }

  // Shuffle
  return result.sort(() => Math.random() - 0.5);
}

function generateMainSessions(
  userId: string,
  workspaceId: string,
  project: string,
  language: string,
  durations: number[],
): Array<typeof schema.codingSessions.$inferInsert> {
  const sessions: Array<typeof schema.codingSessions.$inferInsert> = []
  const weekStart = new Date("2026-06-01T00:00:00Z")
  const usedDays = new Set<number>()

  for (let i = 0; i < durations.length; i++) {
    const secs = durations[i]
    let dayOffset: number
    
    // Distribute days 0 to 4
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

    const hour = 14 + Math.floor(Math.random() * 4) // 14-18 UTC
    const minute = Math.floor(Math.random() * 4) * 15
    const startDate = new Date(weekStart)
    startDate.setUTCDate(startDate.getUTCDate() + dayOffset)
    startDate.setUTCHours(hour, minute, 0, 0)
    const endDate = new Date(startDate.getTime() + secs * 1000)

    const cat = pickCategory()
    sessions.push({
      userId,
      workspaceId,
      project,
      language,
      durationSeconds: secs,
      source: "ide",
      category: cat,
      isWrite: isWriteCategory(cat),
      startedAt: startDate,
      endedAt: endDate,
    })
  }
  return sessions
}

function generateMicroSessions(
  userId: string,
  workspaceId: string,
  project: string,
  language: string,
  canWrite: boolean,
  durations: number[],
): Array<typeof schema.codingSessions.$inferInsert> {
  const sessions: Array<typeof schema.codingSessions.$inferInsert> = []
  const weekStart = new Date("2026-06-01T00:00:00Z")
  const categories = ["debugging", "code reviewing", "debugging", "coding"]

  for (let i = 0; i < durations.length; i++) {
    const secs = durations[i]
    const dayOffset = Math.floor(Math.random() * 5) // Mon-Fri
    const hour = Math.random() < 0.5 ? 13 : 19 // 13 or 19 UTC to isolate from main sessions (14-18)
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

function generateOffHoursSessions(
  userId: string,
  workspaceId: string,
  project: string,
  language: string,
  canWrite: boolean,
  durations: number[],
): Array<typeof schema.codingSessions.$inferInsert> {
  const sessions: Array<typeof schema.codingSessions.$inferInsert> = []
  const weekStart = new Date("2026-06-01T00:00:00Z")
  const categories = ["debugging", "coding", "building"]

  for (let i = 0; i < durations.length; i++) {
    const secs = durations[i]
    const isWeekend = Math.random() < 0.6
    let dayOffset: number
    let hour: number

    if (isWeekend) {
      dayOffset = 5 + Math.floor(Math.random() * 2) // Sat or Sun
      hour = 10 + Math.floor(Math.random() * 10) // 10am - 8pm
    } else {
      dayOffset = Math.floor(Math.random() * 5)
      // Outside 9-5
      hour = Math.random() < 0.5
        ? Math.floor(Math.random() * 8) // 0-7
        : 21 + Math.floor(Math.random() * 2) // 21-22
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
    console.log("→ Deleting existing Foxlight Studio workspace and associated data...")
    const wsId = existing[0].id
    
    const members = await db.select({ userId: schema.workspaceMembers.userId })
      .from(schema.workspaceMembers)
      .where(eq(schema.workspaceMembers.workspaceId, wsId))
      
    const userIds = members.map(m => m.userId)
    
    await db.delete(schema.codingSessions).where(eq(schema.codingSessions.workspaceId, wsId))
    await db.delete(schema.workspaceMembers).where(eq(schema.workspaceMembers.workspaceId, wsId))
    await db.delete(schema.workspaces).where(eq(schema.workspaces.id, wsId))
    
    if (userIds.length > 0) {
      await db.delete(schema.users).where(inArray(schema.users.id, userIds))
    }
  }

  const hashedPassword = await hashPassword(PASSWORD)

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


  // ── Create 5 developers with their sessions ──────────────────────────────
  console.log("→ Creating 5 developers and generating exact sessions...")
  let totalSessions = 0

  const microDurations = partitionExact(20000, 40, 180, 840);
  const offDurations = partitionExact(37750, 6, 3600, 10800);
  const mainDurations = partitionExact(625530, 110, 3600, 10800);

  let microIdx = 0;
  let offIdx = 0;
  let mainIdx = 0;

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

    const myMicroCount = (i === DEVELOPERS.length - 1) ? (40 - microIdx) : Math.floor(40 / DEVELOPERS.length);
    const myOffCount = (i === DEVELOPERS.length - 1) ? (6 - offIdx) : Math.floor(6 / DEVELOPERS.length);
    const myMainCount = (i === DEVELOPERS.length - 1) ? (110 - mainIdx) : Math.floor(110 / DEVELOPERS.length);

    const myMicro = microDurations.slice(microIdx, microIdx + myMicroCount);
    microIdx += myMicroCount;

    const myOff = offDurations.slice(offIdx, offIdx + myOffCount);
    offIdx += myOffCount;

    const myMain = mainDurations.slice(mainIdx, mainIdx + myMainCount);
    mainIdx += myMainCount;

    const mainSessions = generateMainSessions(user.id, workspace.id, project, language, myMain)
    for (const s of mainSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += mainSessions.length

    const microSessions = generateMicroSessions(user.id, workspace.id, project, language, true, myMicro)
    for (const s of microSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += microSessions.length

    const offSessions = generateOffHoursSessions(user.id, workspace.id, project, language, true, myOff)
    for (const s of offSessions) await db.insert(schema.codingSessions).values(s)
    totalSessions += offSessions.length
  }
  console.log(`  ✓ 5 developers created — ${totalSessions} sessions generated`)

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("")
  console.log("╔══════════════════════════════════════════════════════════════╗")
  console.log("║                    SEED COMPLETE                            ║")
  console.log("╚══════════════════════════════════════════════════════════════╝")
  console.log("")
  console.log(`  Workspace : Foxlight Studio (Basic plan)`)
  console.log(`  Owner     : Elena Vasquez (primary_owner, no code writes)`)
  console.log(`  Developers: 5`)
  console.log(`  Password  : Demo@123`)
  console.log("")
  console.log("  Login at http://localhost:3000")
  console.log("")
  
  process.exit(0)
}

main().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
