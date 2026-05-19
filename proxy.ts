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
      let deniedResponse: NextResponse;
      const isApi = pathname.startsWith("/api/");

      if (isApi) {
        deniedResponse = decision.reason.isRateLimit()
          ? NextResponse.json({ error: "Too Many Requests" }, { status: 429 })
          : NextResponse.json({ error: "Forbidden" }, { status: 403 });
      } else {
        const title = decision.reason.isRateLimit() ? "Too Many Requests" : "Forbidden";
        const subtitle = decision.reason.isRateLimit() ? "429 Rate Limit" : "403 Forbidden";
        const desc = decision.reason.isRateLimit()
          ? "You've made too many requests in a short period. Please take a deep breath, wait a few moments, and try again."
          : "You do not have permission to view this resource. Please make sure you are logged in with the correct account.";

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - DevPulse</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { background-color: #000000; color: #f4f4f5; font-family: system-ui, -apple-system, sans-serif; }
  </style>
</head>
<body class="relative flex min-h-screen flex-col items-center justify-center p-6 text-center overflow-hidden">
  <div class="absolute inset-0 bg-[linear-gradient(to_right,#1f1f1f12_1px,transparent_1px),linear-gradient(to_bottom,#1f1f1f12_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>
  <div class="absolute -top-40 h-[600px] w-[800px] bg-gradient-to-b from-red-500/5 via-transparent to-transparent rounded-full blur-[120px] pointer-events-none"></div>
  
  <div class="relative max-w-md w-full border border-white/[0.06] bg-neutral-950/60 backdrop-blur-2xl rounded-2xl p-8 sm:p-10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.8)] overflow-hidden z-10">
    <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10 border border-red-500/20 text-red-400 mb-6">
      <svg class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    </div>
    <div class="space-y-2">
      <p class="text-xs font-bold uppercase tracking-[0.25em] text-red-400">${subtitle}</p>
      <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">${title}</h1>
      <p class="text-sm text-zinc-400 leading-relaxed max-w-sm mx-auto">${desc}</p>
    </div>
    <div class="pt-6">
      <a href="/dashboard" class="inline-flex w-full justify-center items-center h-11 px-6 font-semibold bg-white text-black hover:bg-zinc-200 transition-all rounded-xl shadow-lg shadow-white/5">
        Return to Dashboard
      </a>
    </div>
  </div>
</body>
</html>`;

        deniedResponse = new NextResponse(html, {
          status: decision.reason.isRateLimit() ? 429 : 403,
          headers: { "Content-Type": "text/html" },
        });
      }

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
