"use client"

import { AppSidebar } from "./app-sidebar"
import type { Role } from "@/types"

export interface WorkspaceItem {
  id: string
  name: string
  slug: string
}

export function DashboardShell({
  children,
  user,
  role = "developer",
  workspaces = [],
  activeWorkspace,
}: {
  children: React.ReactNode
  user: { name?: string | null; email?: string | null; image?: string | null }
  role?: Role
  workspaces?: WorkspaceItem[]
  activeWorkspace?: WorkspaceItem
}) {
  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      <AppSidebar 
        user={user} 
        role={role} 
        workspaces={workspaces} 
        activeWorkspace={activeWorkspace} 
      />
      <main className="flex flex-1 flex-col lg:ml-64">
        {children}
      </main>
    </div>
  )
}
