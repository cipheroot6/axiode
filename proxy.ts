import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/auth.config";
import { NextResponse } from "next/server";
import { aj, ajAuth } from "@/lib/arcjet/client";

const { auth } = NextAuth(authConfig);

// ─── Module-level constants (evaluated once at startup, not per-request) ─────
//
// Previously these were defined inside the handler, which meant new arrays were
// allocated and process.env was re-read on every single Edge invocation.

const IS_DEV = process.env.NODE_ENV === "development";

// Member-only dev pages: owners should be redirected away
const DEV_PAGE_ROUTES = ["/dashboard", "/analytics", "/sessions", "/github"];
// Owner-only pages: devs should be redirected away
const OWNER_PAGE_ROUTES = ["/team", "/billing", "/insights", "/reports", "/settings", "/workspace"];
// All routes that require authentication
const DASHBOARD_ROUTES = ["/dashboard", "/settings", "/billing", "/analytics", "/reports", "/sessions", "/team", "/github"];

// CSP split into static parts so we only interpolate the nonce token at request time,
// avoiding a full template-literal rebuild of the entire 300-char string every request.
const CSP_SCRIPT_SRC_DEV =
  "'self' 'unsafe-inline' 'unsafe-eval' https://*.sentry.io https://va.vercel-scripts.com";
const CSP_REST =
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "img-src 'self' blob: data: https://avatars.githubusercontent.com https://lh3.googleusercontent.com https://res.cloudinary.com; " +
  "font-src 'self' data: https://fonts.gstatic.com; " +
  "connect-src 'self' https://*.sentry.io; " +
  "frame-src 'self'; media-src 'self'; object-src 'none'; " +
  "base-uri 'self'; form-action 'self'; frame-ancestors 'none';";

// Dev CSP is static (no nonce) — compute once at module load
const DEV_CSP = `default-src 'self'; script-src ${CSP_SCRIPT_SRC_DEV}; ${CSP_REST}`;
// Prod CSP prefix/suffix — nonce is spliced in at request time
const PROD_CSP_PREFIX = "'self' 'nonce-";
const PROD_CSP_SUFFIX = `' 'strict-dynamic' https://*.sentry.io https://va.vercel-scripts.com`;

function buildCsp(nonce: string): string {
  if (IS_DEV) return DEV_CSP;
  return `default-src 'self'; script-src ${PROD_CSP_PREFIX}${nonce}${PROD_CSP_SUFFIX}; ${CSP_REST}`;
}

// Security headers that are the same on every response (no nonce dependency).
// Stored as a flat array of pairs to avoid repeated string construction.
const STATIC_SEC_HEADERS: readonly [string, string][] = [
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "DENY"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["Permissions-Policy", "camera=(), microphone=(), geolocation=()"],
  ["Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload"],
];

function applyStaticHeaders(res: NextResponse): void {
  for (const [k, v] of STATIC_SEC_HEADERS) res.headers.set(k, v);
}

// ─────────────────────────────────────────────────────────────────────────────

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
  const isHeartbeatRoute = pathname.startsWith("/api/v1/users/current");

  const isMarketingRoute =
    (pathname === "/" || pathname.startsWith("/pricing")) &&
    !pathname.startsWith("/join");

  const isDevPageRoute = DEV_PAGE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route + "/")
  );
  const isOwnerPageRoute = OWNER_PAGE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route + "/")
  );
  const isDashboardRoute =
    DASHBOARD_ROUTES.some((route) => pathname.startsWith(route)) ||
    pathname.startsWith("/api/user");

  const userRole = req.auth?.user?.role;
  const isAdmin = userRole === "primary_owner" || userRole === "co_owner";
  const isMember = userRole === "member" || userRole === "developer";

  // Used to skip Arcjet for requests that will redirect anyway
  const willRedirect =
    (isDashboardRoute && !req.auth) ||
    ((isAuthPageRoute || isMarketingRoute) && req.auth) ||
    (isDevPageRoute && isAdmin) ||
    (isOwnerPageRoute && isMember);

  // ── Arcjet rate limiting ────────────────────────────────────────────────────
  // Only apply rate limiting to requests that won't redirect or are API routes.
  // Heartbeat routes are excluded — they use per-token rate limiting in the handler.
  if ((!willRedirect || isAuthApiRoute) && !isHeartbeatRoute) {
    const arcjetClient = isAuthRoute ? ajAuth : aj;
    const decision = await arcjetClient.protect(req, { requested: 1 });

    if (decision.isDenied()) {
      const isApi = pathname.startsWith("/api/");

      // ── API denied (JSON) — no nonce needed, no CSP body to protect ────────
      if (isApi) {
        const deniedResponse = decision.reason.isRateLimit()
          ? NextResponse.json({ error: "Too Many Requests" }, { status: 429 })
          : NextResponse.json({ error: "Forbidden" }, { status: 403 });
        applyStaticHeaders(deniedResponse);
        return deniedResponse;
      }

      // ── HTML denied page — nonce only generated here ────────────────────────
      const nonce = btoa(crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g, "");
      const csp = buildCsp(nonce);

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

      const deniedResponse = new NextResponse(html, {
        status: decision.reason.isRateLimit() ? 429 : 403,
        headers: { "Content-Type": "text/html" },
      });
      applyStaticHeaders(deniedResponse);
      deniedResponse.headers.set("Content-Security-Policy", csp);
      return deniedResponse;
    }
  }

  // ── Redirect path — skip nonce, skip headers copy ───────────────────────────
  //
  // Redirect responses (302/303) are never rendered by the browser — it immediately
  // follows the Location header. Setting CSP or x-nonce on them is wasted CPU:
  //   • The browser ignores CSP on redirect responses (no document to protect)
  //   • new Headers(req.headers) copies all incoming headers only to be thrown away
  //   • crypto.randomUUID() + btoa() + regex runs for nothing
  //
  // HSTS and other non-CSP headers are still applied (browsers do honour HSTS on
  // redirect responses). willRedirect also covers isMarketingRoute which falls
  // through to pass-through, so we use the precise redirect-target conditions here.

  const isRedirectResponse =
    ((isAuthPageRoute || pathname === "/") && !!req.auth) ||
    (isDevPageRoute && isAdmin) ||
    (isOwnerPageRoute && isMember) ||
    (isDashboardRoute && !req.auth);

  if (isRedirectResponse) {
    let targetUrl = "/dashboard";

    if ((isAuthPageRoute || pathname === "/") && req.auth) {
      const callbackUrl = req.nextUrl.searchParams.get("callbackUrl");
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
    } else if (isDevPageRoute && isAdmin) {
      targetUrl = "/team/overview";
    } else if (isOwnerPageRoute && isMember) {
      targetUrl = "/dashboard";
    } else {
      // isDashboardRoute && !req.auth
      targetUrl = "/login";
    }

    const response = NextResponse.redirect(new URL(targetUrl, req.url));
    applyStaticHeaders(response);
    return response;
  }

  // ── Pass-through — generate nonce, build CSP, inject into request headers ───
  const nonce = btoa(crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g, "");
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  applyStaticHeaders(response);
  response.headers.set("Content-Security-Policy", csp);
  return response;
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
