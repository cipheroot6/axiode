export const revalidate = 60

import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { workspaceMembers } from "@/lib/db/schema"
import { eq, and, inArray } from "drizzle-orm"
import { ReportBuilder } from "@/components/owner/ReportBuilder"

export default async function ReportBuilderPage() {
  const session = await getSession()
  if (!session?.user?.id) redirect("/login")

  const membership = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.userId, session.user.id),
      inArray(workspaceMembers.role, ["primary_owner", "co_owner"])
    ),
  })
  if (!membership) redirect("/dashboard")

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Report Builder</h1>
        <p className="text-sm text-muted-foreground/60 font-medium">
          Generate branded client reports with session data.
        </p>
      </div>

      <ReportBuilder workspaceId={membership.workspaceId} />
    </div>
  )
}
