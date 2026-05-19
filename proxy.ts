import { auth } from "@/lib/auth/config";
import { NextResponse } from "next/server";
import { aj, ajAuth } from "@/lib/arcjet/client";

export const proxy = auth(async (req) => {
  const { pathname } = req.nextUrl;

  const isAuthPageRoute =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password");
  const isAuthApiRoute = pathname.startsWith("/api/auth/callback/credentials");
  const isAuthRoute = isAuthPageRoute || isAuthApiRoute;

  const isMarketingRoute =
    (pathname === "/" || pathname.startsWith("/pricing")) &&
    !pathname.startsWith("/join");

  // Member-only dev pages: owners should be redirected away
  const devPageRoutes = ["/dashboard", "/analytics", "/sessions", "/github"];
  const isDevPageRoute = devPageRoutes.some((route) => pathname === route);

  const dashboardRoutes = [
    "/dashboard",
    "/settings",
    "/billing",
    "/analytics",
    "/reports",
    "/sessions",
    "/team",
    "/github",
  ];
  const isDashboardRoute =
    dashboardRoutes.some((route) => pathname.startsWith(route)) ||
    pathname.startsWith("/api/user");

  // Check if this request would result in a redirect BEFORE applying rate limiting
  // This prevents redirect loops from exhausting the rate limit quota
  const userRole = req.auth?.user?.role;
  const isAdmin = userRole === "primary_owner" || userRole === "co_owner";

  const willRedirect =
    (isDashboardRoute && !req.auth) ||
    ((isAuthPageRoute || isMarketingRoute) && req.auth) ||
    (isDevPageRoute && isAdmin);

  // Only apply rate limiting to requests that won't redirect or are API routes
  if (!willRedirect || isAuthApiRoute) {
    const arcjetClient = isAuthRoute ? ajAuth : aj;
    const decision = await arcjetClient.protect(req, { requested: 1 });

    if (decision.isDenied()) {
      const deniedResponse = decision.reason.isRateLimit()
        ? NextResponse.json({ error: "Too Many Requests" }, { status: 429 })
        : NextResponse.json({ error: "Forbidden" }, { status: 403 });

      // Inject security headers to rate limit responses
      deniedResponse.headers.set("X-Content-Type-Options", "nosniff");
      deniedResponse.headers.set("X-Frame-Options", "DENY");
      deniedResponse.headers.set(
        "Referrer-Policy",
        "strict-origin-when-cross-origin",
      );
      deniedResponse.headers.set(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
      );
      const csp =
        "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.sentry.io https://va.vercel-scripts.com; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://avatars.githubusercontent.com https://lh3.googleusercontent.com; font-src 'self' data:; connect-src 'self' https://*.sentry.io; frame-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';";
      deniedResponse.headers.set("Content-Security-Policy", csp);
      return deniedResponse;
    }
  }

  let response: NextResponse;

  // Redirect authenticated users away from auth pages and landing page
  if ((isAuthPageRoute || pathname === "/") && req.auth) {
    const callbackUrl = req.nextUrl.searchParams.get("callbackUrl");
    response = NextResponse.redirect(
      new URL(callbackUrl || "/dashboard", req.url),
    );
  }
  // Redirect owners and co-owners away from member-only dev pages
  else if (isDevPageRoute && isAdmin) {
    response = NextResponse.redirect(new URL("/team/overview", req.url));
  }
  // Redirect unauthenticated users trying to access dashboard routes to /login
  else if (isDashboardRoute && !req.auth) {
    response = NextResponse.redirect(new URL("/login", req.url));
  } else {
    response = NextResponse.next();
  }

  // Inject security headers to normal responses
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );

  const csp =
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.sentry.io https://va.vercel-scripts.com; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://avatars.githubusercontent.com https://lh3.googleusercontent.com; font-src 'self' data:; connect-src 'self' https://*.sentry.io; frame-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';";
  response.headers.set("Content-Security-Policy", csp);

  return response;
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/webhooks|api/heartbeat).*)",
  ],
};
