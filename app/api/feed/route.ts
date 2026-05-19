import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/config"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { getActivityFeed } from "@/lib/db/queries/owner"
import { eq, and } from "drizzle-orm"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const workspaceId = req.nextUrl.searchParams.get("workspaceId")
  if (!workspaceId) return NextResponse.json({ error: "Missing workspaceId" }, { status: 400 })

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, session.user.id)
    ),
  })
  if (!membership || (membership.role !== "primary_owner" && membership.role !== "co_owner")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const feed = await getActivityFeed(workspaceId, 50)
  return NextResponse.json(feed)
}
