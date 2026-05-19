import { NextResponse } from "next/server"
import { auth } from "@/lib/auth/config"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, AppError } from "@/lib/errors"

export async function GET() {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      throw new AuthError("Unauthorized")
    }

    const [membership] = await db
      .select({ id: workspaceMembers.id })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.userId, session.user.id))
      .limit(1)

    return NextResponse.json({ hasWorkspace: !!membership })
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}
