import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/auth.config";
import { NextResponse } from "next/server";
import { aj, ajAuth } from "@/lib/arcjet/client";

const { auth } = NextAuth(authConfig);

export const proxy = auth(async (req) => {
  const { pathname } = req.nextUrl;

  const isAuthPageRoute =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password");
  const isAuthApiRoute = 
    pathname.startsWith("/api/auth/callback/credentials") ||
    pathname.startsWith("/api/auth/signin/email") ||
    pathname.startsWith("/api/auth/providers") ||
    pathname.startsWith("/api/auth/csrf");
  const isAuthRoute = isAuthPageRoute || isAuthApiRoute;

  // Heartbeat endpoints use token-based rate limiting only (not IP-based)
  // Arcjet IP limits would block an entire agency sharing one office IP
  const isHeartbeatRoute =
    pathname.startsWith("/api/v1/users/current");

  const isMarketingRoute =
    (pathname === "/" || pathname.startsWith("/pricing")) &&
    !pathname.startsWith("/join");

  // Member-only dev pages: owners should be redirected away
  const devPageRoutes = ["/dashboard", "/analytics", "/sessions", "/github"];
  const isDevPageRoute = devPageRoutes.some((route) => pathname === route || pathname.startsWith(route + "/"));

  // Owner-only pages: devs should be redirected away
  const ownerPageRoutes = ["/team", "/billing", "/insights", "/reports", "/settings", "/workspace"];
  const isOwnerPageRoute = ownerPageRoutes.some((route) => pathname === route || pathname.startsWith(route + "/"));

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
  const isMember = userRole === "member" || userRole === "developer";

  const willRedirect =
    (isDashboardRoute && !req.auth) ||
    ((isAuthPageRoute || isMarketingRoute) && req.auth) ||
    (isDevPageRoute && isAdmin) ||
    (isOwnerPageRoute && isMember);

  // Only apply rate limiting to requests that won't redirect or are API routes
  // Heartbeat routes are excluded — they use per-token rate limiting in the handler
  if ((!willRedirect || isAuthApiRoute) && !isHeartbeatRoute) {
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
  <title>${title} - Axiode</title>
  <style>
    body {
      background-color: #000000;
      color: #f4f4f5;
      font-family: system-ui, -apple-system, sans-serif;
      position: relative;
      display: flex;
      min-height: 100vh;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      margin: 0;
      overflow: hidden;
      box-sizing: border-box;
    }
    * { box-sizing: border-box; }
    .grid-pattern {
      position: absolute;
      inset: 0;
      background-image: linear-gradient(to right, rgba(31,31,31,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(31,31,31,0.07) 1px, transparent 1px);
      background-size: 4rem 4rem;
      mask-image: radial-gradient(ellipse 60% 50% at 50% 0%, #000 70%, transparent 100%);
      -webkit-mask-image: radial-gradient(ellipse 60% 50% at 50% 0%, #000 70%, transparent 100%);
      pointer-events: none;
    }
    .glow {
      position: absolute;
      top: -10rem;
      height: 600px;
      width: 800px;
      background: linear-gradient(to bottom, rgba(239, 68, 68, 0.05), transparent);
      border-radius: 9999px;
      filter: blur(120px);
      pointer-events: none;
    }
    .card {
      position: relative;
      max-width: 28rem;
      width: 100%;
      border: 1px solid rgba(255, 255, 255, 0.06);
      background-color: rgba(10, 10, 10, 0.6);
      backdrop-filter: blur(40px);
      -webkit-backdrop-filter: blur(40px);
      border-radius: 1rem;
      padding: 2rem;
      box-shadow: 0 32px 64px -16px rgba(0, 0, 0, 0.8);
      overflow: hidden;
      z-index: 10;
    }
    @media (min-width: 640px) {
      .card {
        padding: 2.5rem;
      }
    }
    .icon-container {
      margin-left: auto;
      margin-right: auto;
      display: flex;
      height: 4rem;
      width: 4rem;
      align-items: center;
      justify-content: center;
      border-radius: 9999px;
      background-color: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.2);
      color: rgb(248, 113, 113);
      margin-bottom: 1.5rem;
    }
    .icon-svg {
      height: 2rem;
      width: 2rem;
    }
    .space-y-2 > * + * {
      margin-top: 0.5rem;
    }
    .subtitle {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.25em;
      color: rgb(248, 113, 113);
      margin: 0;
    }
    .title {
      font-size: 1.5rem;
      font-weight: 800;
      letter-spacing: -0.025em;
      color: #ffffff;
      margin: 0;
    }
    @media (min-width: 640px) {
      .title {
        font-size: 1.875rem;
      }
    }
    .desc {
      font-size: 0.875rem;
      color: rgb(161, 161, 170);
      line-height: 1.625;
      max-width: 24rem;
      margin-left: auto;
      margin-right: auto;
      margin-top: 0.5rem;
    }
    .btn-container {
      padding-top: 1.5rem;
    }
    .btn {
      display: inline-flex;
      width: 100%;
      justify-content: center;
      align-items: center;
      height: 2.75rem;
      padding-left: 1.5rem;
      padding-right: 1.5rem;
      font-weight: 600;
      background-color: #ffffff;
      color: #000000;
      text-decoration: none;
      transition: all 0.2s ease;
      border-radius: 0.75rem;
      box-shadow: 0 10px 15px -3px rgba(255, 255, 255, 0.05);
      border: none;
      cursor: pointer;
    }
    .btn:hover {
      background-color: rgb(228, 228, 231);
    }
  </style>
</head>
<body>
  <div class="grid-pattern"></div>
  <div class="glow"></div>
  
  <div class="card">
    <div class="icon-container">
      <svg class="icon-svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    </div>
    <div class="space-y-2">
      <p class="subtitle">${subtitle}</p>
      <h1 class="title">${title}</h1>
      <p class="desc">${desc}</p>
    </div>
    <div class="btn-container">
      <a href="/dashboard" class="btn">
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
      deniedResponse.headers.set(
        "Strict-Transport-Security",
        "max-age=63072000; includeSubDomains; preload",
      );
      
      const nonce = btoa(crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g, "");
      const isDev = process.env.NODE_ENV === "development";
      const scriptSrc = isDev
        ? "'self' 'unsafe-inline' 'unsafe-eval' https://*.sentry.io https://va.vercel-scripts.com"
        : `'self' 'nonce-${nonce}' 'strict-dynamic' https://*.sentry.io https://va.vercel-scripts.com`;
      
      const csp = `default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' blob: data: https://avatars.githubusercontent.com https://lh3.googleusercontent.com https://res.cloudinary.com; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://*.sentry.io; frame-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';`;
      deniedResponse.headers.set("Content-Security-Policy", csp);
      return deniedResponse;
    }
  }

  const nonce = btoa(crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g, "");
  const isDev = process.env.NODE_ENV === "development";
  const scriptSrc = isDev
    ? "'self' 'unsafe-inline' 'unsafe-eval' https://*.sentry.io https://va.vercel-scripts.com"
    : `'self' 'nonce-${nonce}' 'strict-dynamic' https://*.sentry.io https://va.vercel-scripts.com`;

  const csp = `default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' blob: data: https://avatars.githubusercontent.com https://lh3.googleusercontent.com https://res.cloudinary.com; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://*.sentry.io; frame-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';`;

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  let response: NextResponse;

  // Redirect authenticated users away from auth pages and landing page
  if ((isAuthPageRoute || pathname === "/") && req.auth) {
    const callbackUrl = req.nextUrl.searchParams.get("callbackUrl");
    let targetUrl = "/dashboard";
    if (callbackUrl) {
      try {
        const parsedTarget = new URL(callbackUrl, req.url);
        if (parsedTarget.origin === req.nextUrl.origin) {
          targetUrl = callbackUrl;
        }
      } catch {
        // Fallback to /dashboard
      }
    }
    response = NextResponse.redirect(
      new URL(targetUrl, req.url),
    );
  }
  // Redirect owners and co-owners away from member-only dev pages
  else if (isDevPageRoute && isAdmin) {
    response = NextResponse.redirect(new URL("/team/overview", req.url));
  }
  // Redirect devs away from owner-only pages
  else if (isOwnerPageRoute && isMember) {
    response = NextResponse.redirect(new URL("/dashboard", req.url));
  }
  // Redirect unauthenticated users trying to access dashboard routes to /login
  else if (isDashboardRoute && !req.auth) {
    response = NextResponse.redirect(new URL("/login", req.url));
  } else {
    response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // Inject security headers to normal responses
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload",
  );
  response.headers.set("Content-Security-Policy", csp);

  return response;
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
