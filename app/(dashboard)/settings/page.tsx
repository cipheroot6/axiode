import { getSession } from "@/lib/auth/helpers"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { apiKeys } from "@/lib/db/schema"
import { eq, desc } from "drizzle-orm"
import { ApiKeyManager } from "./api-key-manager"
import { ProfileForm } from "@/components/settings/profile-form"

export default async function SettingsPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")

  const userId = session.user.id
  if (!userId) redirect("/login")

  const userApiKeys = await db.query.apiKeys.findMany({
    where: eq(apiKeys.userId, userId),
    orderBy: [desc(apiKeys.createdAt)],
  })

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section>
        <ProfileForm
          user={{
            name: session.user.name ?? null,
            email: session.user.email ?? "",
            image: session.user.image ?? null,
          }}
        />
      </section>

      <section>
        <ApiKeyManager
          initialKeys={userApiKeys.map((key) => ({
            id: key.id,
            name: key.name,
            lastUsedAt: key.lastUsedAt,
            createdAt: key.createdAt,
          }))}
        />
      </section>
    </div>
  )
}
