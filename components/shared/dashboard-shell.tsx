"use client"

import { AppSidebar } from "./app-sidebar"

export function DashboardShell({
  children,
  user,
  isOwner = false,
}: {
  children: React.ReactNode
  user: { name?: string | null; email?: string | null; image?: string | null }
  isOwner?: boolean
}) {
  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      <AppSidebar user={user} isOwner={isOwner} />
      <main className="flex flex-1 flex-col lg:ml-64">
        {children}
      </main>
    </div>
  )
}
