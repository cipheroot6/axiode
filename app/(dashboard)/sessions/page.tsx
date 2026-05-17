import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { SessionTimer } from "@/components/sessions"

export default async function SessionsPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: eq(workspaceMembers.userId, userId),
  })

  if (!membership) redirect("/onboarding")

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Sessions</h1>
      <SessionTimer workspaceId={membership.workspaceId} />
    </div>
  )
}
