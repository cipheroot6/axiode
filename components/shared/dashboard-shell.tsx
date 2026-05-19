"use client"

import { AppSidebar } from "./app-sidebar"
import type { Role } from "@/types"

export function DashboardShell({
  children,
  user,
  role = "developer",
}: {
  children: React.ReactNode
  user: { name?: string | null; email?: string | null; image?: string | null }
  role?: Role
}) {
  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      <AppSidebar user={user} role={role} />
      <main className="flex flex-1 flex-col lg:ml-64">
        {children}
      </main>
    </div>
  )
}
