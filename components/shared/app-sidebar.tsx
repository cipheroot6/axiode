"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import logoIcon from "@/app/icon.png"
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
  GitBranch,
  Settings,
  Menu,
  LogOut,
  Users,
  FolderOpen,
  TrendingUp,
  Activity,
  FileText,
  Building2,
} from "lucide-react"
import { signOut } from "next-auth/react"

export type NavItem = {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Sessions", href: "/sessions", icon: Clock },
  { label: "GitHub", href: "/github", icon: GitBranch },
  { label: "Settings", href: "/settings", icon: Settings },
]

const ownerNavItems: NavItem[] = [
  { label: "Team Overview", href: "/team/overview", icon: Users },
  { label: "Projects", href: "/projects", icon: FolderOpen },
  { label: "Insights", href: "/insights", icon: TrendingUp },
  { label: "Activity Feed", href: "/team/feed", icon: Activity },
  { label: "Report Builder", href: "/reports/builder", icon: FileText },
  { label: "Workspace", href: "/workspace", icon: Building2 },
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

function SidebarLogo() {
  return (
    <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-6">
      <Image
        src={logoIcon}
        alt="Axiode logo"
        width={28}
        height={28}
        className="rounded-md object-contain"
      />
      <span className="text-sm font-semibold text-sidebar-foreground">
        Axiode
      </span>
    </div>
  )
}

export function AppSidebar({
  user,
  role = "developer",
}: {
  user: { name?: string | null; email?: string | null; image?: string | null }
  role?: Role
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
              <SidebarLogo />
              <SidebarNav currentPath={pathname} onItemClick={() => setOpen(false)} role={role} />
              <SidebarUser user={user} />
            </div>
          </SheetContent>
        </Sheet>
        <span className="text-sm font-semibold tracking-wider uppercase text-foreground/90">Axiode</span>
      </div>

      {/* Desktop: fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <SidebarLogo />
        <SidebarNav currentPath={pathname} role={role} />
        <SidebarUser user={user} />
      </aside>
    </>
  )
}
