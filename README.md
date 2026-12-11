<div align="center">

<img src="public/logo.png" alt="Axiode Logo" width="112" style="border-radius: 24px; margin-bottom: 16px;" />

### Distributed Developer Telemetry, AI Code Attribution & Engineering Analytics Platform

[![Next.js 16](https://img.shields.io/badge/Next.js-16.2.6-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.2.4-087EA4?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers_%26_KV-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Supabase PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase_%2B_PL%2FpgSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![Upstash Redis & QStash](https://img.shields.io/badge/Upstash-Redis_%26_QStash-00E9A3?style=for-the-badge&logo=upstash&logoColor=black)](https://upstash.com/)
[![Sentry](https://img.shields.io/badge/Sentry-Observability-362D59?style=for-the-badge&logo=sentry&logoColor=white)](https://sentry.io/)

<p align="center">
  <a href="https://axiode.vercel.app"><strong>Live Demo</strong></a> ·
  <a href="#%EF%B8%8F-system-architecture"><strong>Architecture</strong></a> ·
  <a href="#-cloudflare-edge-heartbeat-pipeline"><strong>Edge Pipeline</strong></a> ·
  <a href="#-cross-ide-ecosystem"><strong>IDE Plugins</strong></a> ·
  <a href="#-platform-features"><strong>Features</strong></a> ·
  <a href="./docs/SETUP.md"><strong>Setup Docs</strong></a>
</p>

</div>

---

## 📌 Overview

Manual time trackers miss **micro-sessions (<15 min)**, **off-hours debugging**, and the rapidly growing split between **human-authored** and **AI-generated** code. **Axiode** solves this passively at the editor layer:

1. **Zero-Friction Capture:** Lightweight plugins across **VS Code, VS Code forks (Antigravity, Cursor, Windsurf, Trae, Void), and all JetBrains IDEs** emit activity heartbeats automatically—no start/stop timers.
2. **Edge-First Ingestion:** Heartbeats hit a **0ms cold-start Cloudflare Worker** authenticated via **Cloudflare KV**, protected by per-user rate limiting, and never exposing database credentials at the edge.
3. **Atomic Session Reconstruction:** A custom **PL/pgSQL telemetry engine** merges raw heartbeats into clean, timezone-aware coding sessions with AI path sanitization, midnight day breakers, and AI vs. human line attribution.
4. **Actionable Team Intelligence:** A multi-tenant **Next.js 16** platform surfaces live team pulse, AI coding ratios, unbilled micro-session leaks, and browser-generated client PDF reports.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Collectors["IDE Collectors"]
        VS["VS Code & Forks<br/>axiode-vscode"]
        JB["JetBrains IDEs<br/>jetbrains-axiode"]
    end

    Browser(["Web Browser<br/>Owners & Developers"])

    subgraph Edge["Cloudflare Edge"]
        W(["axiode-heartbeat-api<br/>0ms Worker · waka_ → axiode_"])
        KV[("Cloudflare KV<br/>API_KEYS · 120s error bridge")]
        RL{{"RATE_LIMITER<br/>120 req/60s · 100-item chunks"}}
    end

    subgraph Supabase["Supabase PostgreSQL"]
        RPC[["PL/pgSQL RPCs<br/>log_heartbeats_batch<br/>get_daily_coding_stats"]]
        PG[("coding_sessions + RLS<br/>8 composite indexes")]
    end

    subgraph Web["Next.js 16 Platform"]
        PROXY{{"proxy.ts + Arcjet<br/>CSP nonces · RBAC"}}
        APP["Next.js 16 + NextAuth v5<br/>AES-256-GCM · safeAction · jsPDF"]
        INFRA[("Upstash Redis & QStash<br/>Brevo · Lemon Squeezy")]
    end

    VS -->|"heartbeats / statusbar"| W
    JB -->|"heartbeats / statusbar"| W
    W -->|"KV auth"| KV
    KV -->|"userId"| RL
    RL <-->|"PostgREST RPC"| RPC
    RPC --> PG

    Browser -->|"HTTPS"| PROXY
    PROXY --> APP
    KV <-->|"Sync axiode_ keys"| APP
    APP <-->|"Drizzle ORM"| PG
    APP -->|"Cache · Cron · Billing"| INFRA
```

---

## ⚡ Cloudflare Edge Heartbeat Pipeline

Rather than routing high-frequency IDE telemetry through serverless Node.js routes, Axiode separates ingestion into a dedicated **Cloudflare Worker (`axiode-heartbeat-api`)** paired with atomic **Supabase PL/pgSQL RPCs**:

- **Zero DB Credentials at the Edge & Sub-ms KV Auth:** When a developer generates or rotates an `axiode_...` key in Next.js, it is synced directly to Cloudflare's `API_KEYS` KV namespace. The edge Worker validates keys in sub-millisecond KV reads with zero direct SQL connections.
- **WakaTime Wire-Protocol Compatibility:** Accepts both `Authorization: Bearer <key>` and `Basic <base64(:key)>`, transparently normalizes `waka_` / UUID keys to `axiode_`, and handles single or `.bulk` heartbeat arrays—returning exact per-item `[ { data: { id } }, 201 ]` envelopes so upstream CLIs flush offline buffers cleanly.
- **Per-User Edge Rate Limiting:** Uses Cloudflare's native `RATE_LIMITER` (`120 req / 60s` keyed by `userId`, not IP), preventing shared-office NAT lockouts across engineering teams.
- **KV Error-Bridging Pattern:** Upstream IDE CLIs silently drop HTTP `400` errors or stall status-bar polling on bulk `401` responses. When a backend error occurs during bulk ingestion, the Worker caches the failure in KV (`error_${userId}`, 120s TTL) and surfaces it gracefully on the next `statusbar/today` poll.
- **Parallel Chunked RPC Ingestion (`log_heartbeats_batch`):** Incoming heartbeats are sorted chronologically without mutation, chunked into batches of `100`, and dispatched in parallel over PostgREST (`Prefer: return=minimal`) to an atomic PL/pgSQL engine:
  - **15-Minute Gap Heuristic & 120s Sliding Tail:** Merges consecutive heartbeats within `900s` on the same project.
  - **Orphaned Gap Rule:** On project switches, sessions under 15 minutes strip the 120s padding tail and seal cleanly as micro-sessions; longer sessions credit thinking time.
  - **Midnight Day Breakers:** Automatically splits sessions crossing calendar boundaries (`DATE(hb_time) = DATE(latest_ended_at)`).
  - **AI Agent Workspace Sanitization:** Detects telemetry originating inside agent scratch/artifact paths (`/.gemini/`, `/.cline/`, `/.roo/`, `/.aider/`, `/.cursor/tutor/`, `/.openhands/`) and maps activity back to the developer's active client project on that machine.
- **Timezone-Shifted Status Bar Cache (`get_daily_coding_stats`):** Shifts UTC boundaries via `x-timezone-offset` for accurate local-day IDE counters, cached at the edge with `Cache-Control: public, max-age=60`.

---

## 🧩 Cross-IDE Ecosystem

Axiode runs natively across modern desktop, AI-native, and browser-based development environments:

| Ecosystem | Repository | Supported Editors & Runtimes | Key Capabilities |
|---|---|---|---|
| **VS Code & Forks** | [`cipheroot6/axiode-vscode`](https://github.com/cipheroot6/axiode-vscode) | **VS Code**, **Antigravity**, **Cursor**, **Windsurf**, **Trae**, **Void**, **PearAI**, **IDX**, **Kiro**, **Qoder**, **OpenCode**, & **VS Code Web** | Dual **Webpack Node + WebWorker** targets; keystroke-vs-paste diffing (`AI_RECENT_PASTES_TIME_MS`); integrated terminal AI CLI tracking (`claude`, `opencode`, `antigravity`); 24h persisted offline queue (`pending-heartbeats.json`) |
| **JetBrains IDEs** | [`cipheroot6/jetbrains-axiode`](https://github.com/cipheroot6/jetbrains-axiode) | **IntelliJ IDEA**, **WebStorm**, **PyCharm**, **GoLand**, **Rider**, **CLion**, **PhpStorm**, **RubyMine**, **DataGrip**, **Android Studio**, **AppCode** | Native **Java 17** IntelliJ Platform SDK plugin; document, caret, save & scroll listeners; AI vs. human line-change tracking; **Remote SSH** support; non-blocking background status bar updates |

---

## ✨ Platform Features

Ordered from the most complex and unique engineering down to core SaaS capabilities:

### 1. Real-Time AI vs. Human Code Attribution
- **Keystroke vs. Paste Diffing:** Distinguishes single-character human typing from multi-line AI completions and pastes across Copilot, Cursor, Claude Code, Gemini, Codeium, Cody, Continue, Supermaven, Tabnine, and OpenCode.
- **Granular Telemetry:** Tracks `ai_line_changes` vs. `human_line_changes`, active write ratios, top AI agents, and 30-day AI adoption trends (`getAICodingStats`, `getAITrend`, `getAgentBreakdown`).

### 2. Unbilled Effort Insights & Client PDF Report Builder
- **Leakage Quantification:** Flags **Micro-Sessions (<15m)** and **Off-Hours Work** (evenings/weekends) alongside an interactive hourly-rate recovery estimator.
- **Zero-Backend PDF Export:** Filter sessions by project, developer, and date range, inspect the live preview, and export branded client PDF reports directly in the browser via `jsPDF` + `jspdf-autotable`.

### 3. Role-Separated Workspaces for Teams, Owners & Developers
- **Separate Views by Role:** `proxy.ts` and the sidebar enforce distinct navigation and route access for **Primary Owners**, **Co-Owners**, and **Developers**:
  - **Owners & Co-Owners** get a live team overview grid, individual developer drilldowns, a project command center, a filterable team activity feed, unbilled effort insights, client PDF report builder, workspace/member/role management, and plan billing (running in safe demo mode with no real charges).
  - **Developers** get their own personal dashboard with 365-day timezone-aware contribution heatmaps, coding streaks, language/project/AI breakdowns, `O(n)` grouped session logs, and self-service API key rotation synced to Cloudflare KV.
- **Multi-Workspace & Team Onboarding:** Switch between multiple workspaces, invite teammates via email or rotatable shareable links (with plan capacity enforcement), and surface captured micro-sessions & off-hours work on trial expiration.

<div align="center">
  <img src="public/screenshots/01-team-overview.png" alt="Team Overview Grid" width="100%" style="border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />
</div>

<br />

<div align="center">
  <img src="public/screenshots/02-activity-feed.png" alt="Live Activity Feed" width="100%" style="border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />
</div>

<br />

<div align="center">
  <img src="public/screenshots/04-billing-insights.png" alt="Unbilled Effort Insights" width="100%" style="border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />
</div>

<br />

<div align="center">
  <img src="public/screenshots/05-report-builder.png" alt="Custom Report Builder" width="100%" style="border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />
</div>

### 4. Automated Monday Weekly Email Digests & Retention Workers
- **Scheduled Weekly Reports:** Every Monday, an **Upstash QStash** cron job fans out personalized weekly coding summary emails via **Brevo** (total hours, top language, coding streak, and active days).
- **Automated Data Retention:** Daily cron runs 3-way concurrent purges to enforce each workspace's plan history limit.

### 5. Security, Bot Protection & Reliability
- **Arcjet Bot Protection & Rate Limiting:** Edge `proxy.ts` runs **Arcjet** (`aj` / `ajAuth`) to block automated bots and rate-limit auth/API traffic, returning JSON `403`/`429` for APIs and custom dark glassmorphism denial pages for browsers.
- **Cryptographic CSP Nonces & Headers:** Generates a fresh per-request CSP nonce (`'strict-dynamic'`), disables `X-Powered-By`, enforces HSTS / `X-Frame-Options` / `Referrer-Policy`, and skips nonce/header cloning on `302`/`303` redirects.
- **AES-256-GCM + HKDF Token Encryption:** `EncryptedDrizzleAdapter` encrypts OAuth access/refresh/ID tokens at rest with Web Crypto `AES-GCM`, `HKDF-SHA256`, and double-encryption guards, paired with OAuth account-takeover prevention.
- **Redis Negative-Sentinel RBAC Cache & RLS:** `requireWorkspaceRole` caches memberships in Upstash Redis (1h TTL) with `"none"` sentinels (5m TTL) to block repeated unauthorized probes from hitting PostgreSQL, backed by PostgreSQL Row-Level Security and 8 composite indexes on `coding_sessions`.
- **CSPRNG OTPs, Signed Uploads & Error Handling:** Namespace-isolated 6-digit OTPs (`crypto.randomInt`) for email verification, password setup, and workspace deletion; presigned **Cloudinary** avatar uploads; centralized `AppError` / `safeAction()` (50KB payload guard) / `handleApiError()`; **Sentry** observability; and `/api/health`.

---

## 🧰 Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend & UI** | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4, Radix UI, Recharts, Lucide Icons, `jsPDF` |
| **Backend & Security** | Next.js Server Actions (`safeAction`), Next.js 16 Edge `proxy.ts` (CSP Nonces), Arcjet, NextAuth v5 (OAuth + Brevo OTP), AES-256-GCM |
| **Edge Telemetry API** | Cloudflare Workers (ESM), Cloudflare KV (`API_KEYS`), Cloudflare Native `RATE_LIMITER` |
| **Database & ORM** | Supabase PostgreSQL, PL/pgSQL RPCs, Row-Level Security (RLS), Drizzle ORM (`drizzle-kit`) |
| **IDE Plugins** | TypeScript + Dual Webpack Node/WebWorker (`axiode-vscode`), Java 17 + IntelliJ Platform SDK (`jetbrains-axiode`) |
| **Infra, Email & Monitoring** | Upstash Redis, Upstash QStash, Brevo API, Cloudinary, Sentry (`@sentry/nextjs`), Vercel Analytics |

---

## 📚 Documentation & Local Setup

To keep this overview concise, all prerequisites, environment variables, database/RPC setup commands, unit tests, and IDE connection steps live in the docs:

- **[Local Setup & IDE Configuration Guide](./docs/SETUP.md)** — Clone, configure `.env.local`, push Drizzle schema, install Cloudflare RPCs, run tests, and connect your IDE.
- **[Architecture Blueprint](./docs/DEVPLAN.md)** — Detailed engineering design notes and system topology.
- **Public IDE Plugin Repositories:**
  - VS Code & Forks: [github.com/cipheroot6/axiode-vscode](https://github.com/cipheroot6/axiode-vscode)
  - JetBrains IDEs: [github.com/cipheroot6/jetbrains-axiode](https://github.com/cipheroot6/jetbrains-axiode)

---

## 📄 License

Copyright © 2026 Axiode.  
IDE plugins are open source under the BSD-3-Clause License in [`axiode-vscode`](https://github.com/cipheroot6/axiode-vscode) and [`jetbrains-axiode`](https://github.com/cipheroot6/jetbrains-axiode).
