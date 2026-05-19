import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { codingSessions, workspaceMembers } from "@/lib/db/schema"
import { validateApiKey } from "@/lib/auth/api-keys"
import { eq, and, desc } from "drizzle-orm"
import { z } from "zod"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, ValidationError, NotFoundError, AppError } from "@/lib/errors"

const heartbeatSchema = z.object({
  language: z.string().max(50).optional(),
  file: z.string().max(255).optional(),
  project: z.string().max(100).optional(),
  time: z.number(),
  isWrite: z.boolean().optional(),
})

const SESSION_GAP_SECONDS = 120

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization")
    if (!authHeader?.startsWith("Bearer ")) {
      throw new AuthError("Missing or invalid authorization scheme.")
    }

    const rawKey = authHeader.slice(7)
    const apiKey = await validateApiKey(rawKey)
    if (!apiKey) {
      throw new AuthError("Invalid API key.")
    }

    let body: unknown
    try {
      body = await req.json()
    } catch {
      throw new ValidationError("Invalid JSON payload.")
    }

    const parsed = heartbeatSchema.safeParse(body)
    if (!parsed.success) {
      const errorMsg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
      throw new ValidationError(errorMsg)
    }

    const { language, file, project, time } = parsed.data
    const occurredAt = new Date(time * 1000)
    const inferredProject = project ?? inferProjectFromPath(file)

    const [membership] = await db
      .select({ workspaceId: workspaceMembers.workspaceId })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.userId, apiKey.userId))
      .limit(1)

    if (!membership) {
      throw new NotFoundError("No active workspace found for this user.")
    }

    const [recentSession] = await db
      .select()
      .from(codingSessions)
      .where(
        and(
          eq(codingSessions.userId, apiKey.userId),
          eq(codingSessions.source, "ide")
        )
      )
      .orderBy(desc(codingSessions.endedAt))
      .limit(1)

    if (
      !recentSession ||
      (occurredAt.getTime() - recentSession.endedAt.getTime()) / 1000 >
        SESSION_GAP_SECONDS
    ) {
      await db.insert(codingSessions).values({
        userId: apiKey.userId,
        workspaceId: membership.workspaceId,
        language: language ?? null,
        project: inferredProject ?? null,
        source: "ide",
        durationSeconds: 0,
        startedAt: occurredAt,
        endedAt: occurredAt,
      })
    } else {
      const durationSeconds = Math.floor(
        (occurredAt.getTime() - recentSession.startedAt.getTime()) / 1000
      )
      await db
        .update(codingSessions)
        .set({
          endedAt: occurredAt,
          durationSeconds,
          language: language ?? recentSession.language,
        })
        .where(eq(codingSessions.id, recentSession.id))
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}

function inferProjectFromPath(filePath?: string): string | undefined {
  if (!filePath) return undefined
  const normalized = filePath.replace(/\\/g, "/")
  const parts = normalized.split("/")
  const rootDirs = new Set([
    "projects",
    "code",
    "dev",
    "repos",
    "workspace",
    "src",
  ])
  for (let i = parts.length - 2; i >= 0; i--) {
    if (rootDirs.has(parts[i]) && parts[i + 1]) {
      return parts[i + 1]
    }
  }
  return parts.length >= 2 ? parts[parts.length - 2] : undefined
}
