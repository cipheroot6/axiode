import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/config"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { getActivityFeed } from "@/lib/db/queries/owner"
import { eq, and } from "drizzle-orm"
import { handleApiError } from "@/lib/safe-action"
import { AuthError, ValidationError, ForbiddenError, AppError } from "@/lib/errors"

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) throw new AuthError()

    const workspaceId = req.nextUrl.searchParams.get("workspaceId")
    if (!workspaceId) throw new ValidationError("Missing workspaceId")

    const membership = await db.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, session.user.id)
      ),
    })
    if (!membership || (membership.role !== "primary_owner" && membership.role !== "co_owner")) {
      throw new ForbiddenError()
    }

    const feed = await getActivityFeed(workspaceId, 50)
    return NextResponse.json(feed)
  } catch (error) {
    const res = handleApiError(error)
    const status = error instanceof AppError ? error.statusCode : 500
    return NextResponse.json(res, { status })
  }
}
