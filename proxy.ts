import { auth } from "@/lib/auth/config"
import { NextResponse } from "next/server"
import { aj, ajAuth } from "@/lib/arcjet/client"

export const proxy = auth(async (req) => {
  const { pathname } = req.nextUrl

  const isAuthRoute = pathname.startsWith("/login") || pathname.startsWith("/signup") || pathname.startsWith("/forgot-password")
  
  // Step 1: Arcjet security check
  const arcjetClient = isAuthRoute ? ajAuth : aj
  const decision = await arcjetClient.protect(req, { requested: 1 })
  
  if (decision.isDenied()) {
    if (decision.reason.isRateLimit()) {
      return NextResponse.json({ error: "Too Many Requests" }, { status: 429 })
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
  }

  const isMarketingRoute = (pathname === "/" || pathname.startsWith("/pricing")) && !pathname.startsWith("/join")
  const isJoinRoute = pathname.startsWith("/join")
  
  const dashboardRoutes = [
    "/dashboard",
    "/settings",
    "/billing",
    "/analytics",
    "/reports",
    "/sessions",
    "/team",
    "/github"
  ]
  const isDashboardRoute = dashboardRoutes.some(route => pathname.startsWith(route)) || pathname.startsWith("/api/user")

  // Redirect unauthenticated users trying to access dashboard routes to /login
  if (isDashboardRoute && !req.auth) {
    return NextResponse.redirect(new URL("/login", req.url))
  }

  // Redirect authenticated users trying to access auth or marketing routes to /dashboard
  if ((isAuthRoute || isMarketingRoute) && req.auth) {
    return NextResponse.redirect(new URL("/dashboard", req.url))
  }

  return NextResponse.next()
})

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/webhooks|api/heartbeat).*)"],
}
