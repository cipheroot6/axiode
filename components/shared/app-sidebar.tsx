"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import type { Role } from "@/types"
import {
  LayoutDashboard,
  BarChart3,
  Clock,
  Settings,
  Menu,
  LogOut,
  Users,
  FolderOpen,
  TrendingUp,
  Activity,
  FileText,
  Building2,
  CreditCard,
  ChevronsUpDown,
  Plus,
  Check,
} from "lucide-react"
import { signOut } from "next-auth/react"

export interface WorkspaceItem {
  id: string
  name: string
  slug: string
}

export type NavItem = {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Sessions", href: "/sessions", icon: Clock },
  { label: "Settings", href: "/settings", icon: Settings },
]

const ownerNavItems: NavItem[] = [
  { label: "Team Overview", href: "/team/overview", icon: Users },
  { label: "Projects", href: "/projects", icon: FolderOpen },
  { label: "Insights", href: "/insights", icon: TrendingUp },
  { label: "Activity Feed", href: "/team/feed", icon: Activity },
  { label: "Report Builder", href: "/reports/builder", icon: FileText },
  { label: "Workspace", href: "/workspace", icon: Building2 },
  { label: "Billing", href: "/billing", icon: CreditCard },
  { label: "Settings", href: "/settings", icon: Settings },
]

const coOwnerNavItems: NavItem[] = [
  { label: "Team Overview", href: "/team/overview", icon: Users },
  { label: "Projects", href: "/projects", icon: FolderOpen },
  { label: "Insights", href: "/insights", icon: TrendingUp },
  { label: "Activity Feed", href: "/team/feed", icon: Activity },
  { label: "Report Builder", href: "/reports/builder", icon: FileText },
  { label: "Workspace", href: "/workspace", icon: Building2 },
  { label: "Settings", href: "/settings", icon: Settings },
]

function getNavItems(role: Role): NavItem[] {
  if (role === "primary_owner") return ownerNavItems
  if (role === "co_owner") return coOwnerNavItems
  return navItems
}

function SidebarNav({ currentPath, onItemClick, role }: { currentPath: string; onItemClick?: () => void; role?: Role }) {
  const items = getNavItems(role ?? "developer")
  return (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
      {items.map((item) => {
        const isActive =
          currentPath === item.href ||
          currentPath.startsWith(item.href + "/")
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            onClick={onItemClick}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-0",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
            )}
          >
            <item.icon className="size-4 shrink-0" />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

function SidebarUser({
  user,
}: {
  user: { name?: string | null; email?: string | null; image?: string | null }
}) {
  const initials = (user.name ?? user.email ?? "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className="border-t border-sidebar-border px-3 py-3">
      <div className="flex items-center gap-3">
        <Avatar size="sm">
          {user.image && <AvatarImage src={user.image} alt={user.name ?? ""} />}
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium text-sidebar-foreground">
            {user.name ?? "User"}
          </span>
          <span className="truncate text-xs text-sidebar-foreground/60">
            {user.email ?? ""}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={async () => {
            await signOut({ redirect: false })
            window.location.href = "/login"
          }}
          className="text-sidebar-foreground/50 hover:text-sidebar-foreground"
        >
          <LogOut className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}

function WorkspaceSwitcher({
  workspaces,
  activeWorkspace,
}: {
  workspaces: WorkspaceItem[]
  activeWorkspace?: WorkspaceItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [switchId, setSwitchId] = useState<string | null>(null)

  useEffect(() => {
    if (!switchId) return
    document.cookie = `active_workspace_id=${switchId}; path=/; max-age=31536000; SameSite=Lax`
    window.location.href = "/dashboard"
  }, [switchId])

  const handleSwitch = (workspaceId: string) => {
    setSwitchId(workspaceId)
  }

  return (
    <div className="relative border-b border-sidebar-border px-4 py-3">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between rounded-lg p-2 hover:bg-white/[0.04] transition-all duration-200 border border-transparent hover:border-white/[0.06] focus:outline-none cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 border border-primary/20 text-primary shrink-0">
            <Building2 className="size-4 text-primary" />
          </div>
          <div className="flex flex-col items-start min-w-0">
            <span className="text-sm font-semibold text-sidebar-foreground truncate w-full">
              {activeWorkspace?.name ?? "Axiode"}
            </span>
            <span className="text-[10px] text-sidebar-foreground/50 truncate w-full">
              {activeWorkspace?.slug ?? "Select workspace"}
            </span>
          </div>
        </div>
        <ChevronsUpDown className="size-4 text-sidebar-foreground/40 shrink-0 ml-2" />
      </button>

      {isOpen && (
        <>
          <div 
            className="fixed inset-0 z-40 cursor-default" 
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute left-4 right-4 top-[calc(100%-4px)] z-50 mt-1 rounded-xl border border-white/[0.08] bg-[#0c0c0e] p-1.5 shadow-2xl animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="px-2.5 py-1.5">
              <span className="text-[10px] font-bold tracking-wider uppercase text-sidebar-foreground/35">Workspaces</span>
            </div>
            
            <div className="max-h-48 overflow-y-auto space-y-0.5">
              {workspaces.map((w) => {
                const isActive = w.id === activeWorkspace?.id
                return (
                  <button
                    key={w.id}
                    onClick={() => {
                      handleSwitch(w.id)
                      setIsOpen(false)
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors duration-150 cursor-pointer",
                      isActive
                        ? "bg-primary/10 text-white font-medium"
                        : "text-sidebar-foreground/70 hover:bg-white/[0.04] hover:text-white"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={cn(
                        "size-1.5 rounded-full shrink-0",
                        isActive ? "bg-primary" : "bg-sidebar-foreground/20"
                      )} />
                      <div className="min-w-0 flex flex-col">
                        <span className="truncate font-medium text-white">{w.name}</span>
                        <span className="text-[9px] text-muted-foreground/60 truncate">{w.slug}</span>
                      </div>
                    </div>
                    {isActive && <Check className="size-3.5 text-primary shrink-0 ml-2" />}
                  </button>
                )
              })}
            </div>

            <div className="my-1 border-t border-white/[0.06]" />

            <Link
              href="/onboarding"
              prefetch={false}
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-sidebar-foreground/75 hover:bg-white/[0.04] hover:text-white transition-colors duration-150 w-full"
            >
              <Plus className="size-3.5 text-primary" />
              <span>Create New Workspace</span>
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

export function AppSidebar({
  user,
  role = "developer",
  workspaces = [],
  activeWorkspace,
}: {
  user: { name?: string | null; email?: string | null; image?: string | null }
  role?: Role
  workspaces?: WorkspaceItem[]
  activeWorkspace?: WorkspaceItem
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  return (
    <>
      {/* Mobile: Sheet trigger + content overlay */}
      <div className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-white/[0.06] bg-background/80 backdrop-blur-md px-4 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="hover:bg-white/[0.05] transition-colors rounded-lg focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:border-transparent"
            >
              <Menu className="size-5 text-foreground/80" />
              <span className="sr-only">Toggle navigation</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0 border-r border-white/[0.08]" showCloseButton={false}>
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            <SheetDescription className="sr-only">
              Access dashboard pages, settings, and other main navigation links.
            </SheetDescription>
            <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
              <WorkspaceSwitcher workspaces={workspaces} activeWorkspace={activeWorkspace} />
              <SidebarNav currentPath={pathname} onItemClick={() => setOpen(false)} role={role} />
              <SidebarUser user={user} />
            </div>
          </SheetContent>
        </Sheet>
        <span className="text-sm font-semibold tracking-wider uppercase text-foreground/90">Axiode</span>
      </div>

      {/* Desktop: fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <WorkspaceSwitcher workspaces={workspaces} activeWorkspace={activeWorkspace} />
        <SidebarNav currentPath={pathname} role={role} />
        <SidebarUser user={user} />
      </aside>
    </>
  )
}
