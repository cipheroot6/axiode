<div align="center">

<img src="public/logo.png" alt="Axiode Logo" width="120" style="border-radius: 24px; margin-bottom: 16px;" />

### The Autonomous Developer Telemetry & Agency Revenue Recovery Platform

[![Next.js 16](https://img.shields.io/badge/Next.js-16.2.6-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.2.4-blue?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4.0-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_&_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers_&_KV-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Lemon Squeezy](https://img.shields.io/badge/Billing-Lemon_Squeezy-FFC233?style=for-the-badge&logo=lemonsqueezy&logoColor=black)](https://www.lemonsqueezy.com/)
[![Sentry](https://img.shields.io/badge/Sentry-Monitoring-362D59?style=for-the-badge&logo=sentry&logoColor=white)](https://sentry.io/)

<p align="center">
  <a href="https://axiode.vercel.app"><strong>Live Platform</strong></a> ·
  <a href="./docs/DEVPLAN.md"><strong>Architecture Blueprint</strong></a> ·
  <a href="#key-features"><strong>Key Features</strong></a> ·
  <a href="#quickstart--installation"><strong>Quickstart</strong></a> ·
  <a href="#ecosystem-topology"><strong>Monorepo Ecosystem</strong></a>
</p>

</div>

---

## 📌 Overview

**Axiode** is a next-generation developer telemetry and revenue recovery platform engineered specifically for **boutique software agencies, engineering consultancies, and high-velocity teams**.

Traditional time trackers (Harvest, Toggl, Clockify) rely on manual start/stop timers that developers constantly forget to trigger. This causes agencies to forfeit **15–25% of billable revenue** each month in unrecorded work:
1. **Sub-15-minute micro-sessions** (quick bug fixes, code reviews, staging hotfixes).
2. **Off-hours engineering** (evening debugging, weekend client incident response).
3. **The AI Attribution Blindspot** (inability to measure human craftsmanship vs. AI-assisted line velocity).

Axiode runs passively inside developers' IDEs (VS Code and JetBrains), routing heartbeats through Cloudflare Workers at the edge to autonomously reconstruct coding sessions, distinguish human keystrokes from AI code completions, quantify unbilled hours, and export audit-ready PDF invoices.

---

## 🏗️ System Architecture

Axiode operates across a distributed, low-latency architecture:

```mermaid
flowchart TD
    subgraph IDEs["Developer Workstations"]
        VS["vscode-axiode (v1.0.42)<br/>• Keystroke / Paste Diffing<br/>• AI vs Human Detection<br/>• Status Bar Coding Time"]
        JB["jetbrains-axiode (v16.1.4)<br/>• IntelliJ / WebStorm / PyCharm<br/>• Swing Settings Dialog<br/>• Status Bar Integration"]
    end

    subgraph Edge["Cloudflare Edge Network"]
        CF_API["axiode-heartbeat-api<br/>(Cloudflare Worker)"]
        CF_KV[("Cloudflare KV<br/>(API_KEYS Namespace)")]
        CF_RL["Cloudflare Rate Limiter<br/>(120 req / 60s per user)"]

        CF_API <-->|Sub-ms Auth Check| CF_KV
        CF_API -->|Rate Limit Protection| CF_RL
    end

    subgraph Database["PostgreSQL Telemetry Engine (Supabase)"]
        RPC["log_heartbeats_batch() RPC<br/>• 15-Minute Gap Heuristic<br/>• Midnight Day Breakers<br/>• AI Artifact Sanitization<br/>• Session Merging"]
        PG_DB[(Supabase PostgreSQL<br/>• users, workspaces<br/>• workspace_members<br/>• coding_sessions)]

        RPC -->|Direct Write| PG_DB
    end

    subgraph Web["Axiode SaaS Web Platform (Next.js 16)"]
        NEXT["Next.js 16 App Router<br/>• React 19, Tailwind v4<br/>• proxy.ts (Arcjet + CSP)"]
        AUTH["NextAuth v5 (Dual Auth)<br/>• Email/Password + OAuth<br/>• Brevo OTP Verification"]
        CACHE["Upstash Redis<br/>• Membership Cache<br/>• Webhook Idempotency"]
        CRON["Upstash QStash<br/>• Data Retention Purging<br/>• Monday Email Fan-out"]
        BILL["Lemon Squeezy<br/>• Checkout & Subscriptions"]
        MEDIA["Cloudinary<br/>• Face-Centered Avatars"]
    end

    VS -->|Batch Heartbeats POST| CF_API
    JB -->|Heartbeats POST| CF_API
    VS -->|Status Bar GET| CF_API
    JB -->|Status Bar GET| CF_API

    CF_API -->|Chunked HTTP RPC (100 items)| RPC

    NEXT <-->|Drizzle ORM| PG_DB
    NEXT <-->|Auth & Rate Limit| CACHE
    NEXT -->|Provision API Keys| CF_KV
    NEXT -->|Schedule Recurring Tasks| CRON
    CRON -->|Trigger /api/cron| NEXT
    BILL -->|Webhooks /api/webhooks/lemonsqueezy| NEXT
    NEXT -->|Signed Uploads| MEDIA
```

---

## ✨ Key Features & Platform Walkthrough

### 1. Passive IDE Telemetry & Heartbeat Ingestion
- **Zero Manual Timers:** Automatically detects active keystrokes, editor focus changes, and active files.
- **Edge Ingestion Worker:** Telemetry is received by a dedicated Cloudflare Worker (`axiode-heartbeat-api`) with 0ms cold starts, sub-millisecond KV key authentication, and native edge rate limiting.
- **WakaTime Protocol Compatible:** Transparently accepts WakaTime CLI and standard heartbeat payloads (`Bearer` and `Basic` auth) with automated `waka_` to `axiode_` normalization.

### 2. Real-Time AI Coding Attribution
- **Keystroke vs. Paste Diffing:** Detects AI-generated code blocks and completions from Cursor, GitHub Copilot, Claude Code, Cline, and Roo Code.
- **Metrics Breakdown:** Computes real-time `ai_line_changes` vs. `human_line_changes`, calculating the team's AI-to-Human coding ratio.
- **AI Path Sanitization:** Normalizes internal AI agent workspace paths (`/.gemini/`, `/.cline/`, `/.roo/`, `/.cursor/`) back to their parent client project.

### 3. Agency Team Pulse & Live Activity Feed
- **Sub-Minute Visibility:** Real-time pulse feed showing active developers, project context, programming languages, and session duration.
- **Smart Activity Badges:** Instantly flags **Micro-Sessions** (<15m) and **Off-Hours Work** (evenings/weekends) so unbilled efforts never slip through the cracks.
- **Team Overview Grid:** Agency owners monitor active developer count, total hours logged, and top projects at a glance.

<div align="center">
  <img src="public/screenshots/01-team-overview.png" alt="Team Overview Grid" width="48%" style="border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />
  <img src="public/screenshots/02-activity-feed.png" alt="Live Activity Feed" width="48%" style="border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />
</div>

### 4. Billing Insights & Unbilled Revenue Recovery
- **Interactive ROI Calculator:** Agency owners configure their team hourly rate (e.g., $100–$250/hr).
- **Leakage Projections:** Axiode calculates projected monthly and annual revenue recovered from captured micro-sessions and off-hours commits.
- **Automated Day-7 Trial Lockout:** Free trials dynamically summarize high-risk unbilled hours accumulated during the trial, pitching the exact plan needed based on team size.

<div align="center">
  <img src="public/screenshots/04-billing-insights.png" alt="Billing Insights & ROI Calculator" width="48%" style="border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />
  <img src="public/screenshots/05-report-builder.png" alt="Custom Report Builder" width="48%" style="border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />
</div>

### 5. Custom Report Builder & PDF Invoice Generator
- **Multi-Factor Filtering:** Filter billable telemetry by workspace, specific project, developer, and custom date range.
- **Interactive Preview Table:** Review itemized sessions before generating invoices.
- **One-Click PDF Export:** Client-ready, professional PDF summaries built directly in the browser via `jspdf` and `jspdf-autotable`.

### 6. Robust Multi-Tenancy & Edge Security
- **Role-Based Routing:** `primary_owner`, `co_owner`, and `developer` access controls enforced in Next.js 16 root `proxy.ts`.
- **Edge Defense:** Dynamic Content Security Policy (CSP) nonce generation + Arcjet bot and IP protection with custom glassmorphism denial screens.
- **Dual Authentication:** Email/Password (bcrypt/scrypt) + OAuth (Google & GitHub) with Brevo OTP verification and strict anti-account-takeover protection.

---

## 🧰 Tech Stack Breakdown

| Layer | Technologies |
|---|---|
| **Frontend & UI** | Next.js 16 (App Router), React 19, Tailwind CSS v4, Radix UI, Lucide Icons, `next-themes` (Dark/Light), Sonner |
| **Backend & Server** | Next.js Server Actions wrapped in `safeAction`, Next.js 16 Edge `proxy.ts`, Node.js 20+ |
| **Database & ORM** | Supabase PostgreSQL, Drizzle ORM (`drizzle-kit`), Supabase RPC Functions |
| **Edge Telemetry API** | Cloudflare Workers (ESM), Cloudflare KV (`API_KEYS`), Cloudflare Native Rate Limiter |
| **IDE Plugins** | VS Code Extension (TypeScript, Webpack Node/Web targets), JetBrains Plugin (Java 17, IntelliJ Platform SDK) |
| **Authentication** | NextAuth v5 Beta, Encrypted Drizzle Adapter, Brevo OTP Provider, Google & GitHub OAuth |
| **Caching & Messaging** | Upstash Redis (membership cache, sentinel negative TTL), Upstash QStash (cron queue) |
| **Payments & Billing** | Lemon Squeezy (Checkout sessions, customer portal, HMAC webhook verification) |
| **Transactional Email** | Brevo API (OTP verification, workspace invites, weekly Monday digests) |
| **Media & Monitoring** | Cloudinary (signed profile uploads), Sentry (`@sentry/nextjs`), Vercel Analytics |

---

## 🌐 Monorepo Ecosystem

Axiode is coordinated as a multi-project workspace root:

| Directory | Subproject | Description | Primary Commands |
|---|---|---|---|
| [`axiode/`](.) | **Web Application** | Full-stack Next.js 16 SaaS web application | `npm run dev`<br/>`npm test`<br/>`npm run build` |
| [`../axiode-heartbeat-api/`](../axiode-heartbeat-api) | **Edge Ingestion API** | Cloudflare Worker ingesting heartbeats to PostgreSQL | `npx wrangler dev`<br/>`npx wrangler deploy` |
| [`../vscode-axiode/`](../vscode-axiode) | **VS Code Extension** | Real-time desktop & web telemetry extension (v1.0.42) | `npm run compile`<br/>`npm run compile:dev` |
| [`../jetbrains-axiode/`](../jetbrains-axiode) | **JetBrains Plugin** | Native Java 17 plugin for IntelliJ, WebStorm, PyCharm | `./compile.sh` |
| [`../marketting/`](../marketting) | **Market Research** | Boutique agency lead generation sweep on Clutch.co | `./verify.sh` |

---

## ⚡ Quickstart & Installation

### Prerequisites
- **Node.js** 20.x or higher
- **npm** 10.x or higher
- **PostgreSQL** database (e.g., [Supabase](https://supabase.com))
- **Cloudflare** account (for KV and Workers deployment)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/cipheroot/axiode.git
cd axiode
npm install
```

### 2. Configure Environment Variables
Create `.env.local` inside `axiode/`:
```bash
cp .env.example .env.local
```

Fill in your configuration:
```env
# Database
DATABASE_URL="postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres"

# NextAuth v5
AUTH_SECRET="your-32-char-random-secret"
AUTH_URL="http://localhost:3000"

# OAuth Providers
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# Lemon Squeezy Billing
LEMONSQUEEZY_API_KEY="your-ls-api-key"
LEMONSQUEEZY_STORE_ID="your-store-id"
LEMONSQUEEZY_WEBHOOK_SECRET="your-webhook-secret"
LEMONSQUEEZY_BASIC_VARIANT_ID="variant-id"
LEMONSQUEEZY_GROWTH_VARIANT_ID="variant-id"
LEMONSQUEEZY_SCALE_VARIANT_ID="variant-id"
LEMONSQUEEZY_ENTERPRISE_VARIANT_ID="variant-id"

# Upstash Redis & QStash
UPSTASH_REDIS_REST_URL="https://your-redis.upstash.io"
UPSTASH_REDIS_REST_TOKEN="your-redis-token"
QSTASH_URL="https://qstash.upstash.io/v2"
QSTASH_TOKEN="your-qstash-token"
QSTASH_CURRENT_SIGNING_KEY="sig-key"
QSTASH_NEXT_SIGNING_KEY="sig-key"

# Cloudflare KV Provisioning
CLOUDFLARE_API_TOKEN="your-cloudflare-token"
CLOUDFLARE_ACCOUNT_ID="your-account-id"
CLOUDFLARE_KV_NAMESPACE_ID="your-kv-namespace-id"

# Security & Email
ARCJET_KEY="your-arcjet-key"
BREVO_API_KEY="your-brevo-key"
EMAIL_FROM="Axiode <notifications@axiode.dev>"

# Cloudinary & Sentry
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-cloudinary-key"
CLOUDINARY_API_SECRET="your-cloudinary-secret"
SENTRY_DSN="your-sentry-dsn"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
TOKEN_ENCRYPTION_KEY="your-32-byte-hex-encryption-key"
```

### 3. Initialize Database & Deploy Telemetry RPC
Push the Drizzle ORM schema to your Supabase database and deploy the `log_heartbeats_batch` aggregation function:
```bash
# Push schema tables
npm run db:push

# Deploy the high-throughput heartbeat aggregation RPC
npx tsx scripts/setup-cloudflare-rpc.ts
```

### 4. Run Unit Tests
Axiode includes automated test suites validating safe action error handling, Sentry exception captures, and RBAC Redis caching:
```bash
npm test
```

### 5. Launch the Development Server
```bash
npm run dev
```
Navigate to [http://localhost:3000](http://localhost:3000) to access the landing page, sign up, and create your agency workspace.

---

## 🔌 Connecting IDE Extensions

Developers authenticate with their IDE extensions using their personal Axiode API Key (`axiode_...`) generated in **Settings > API Key**:

### VS Code Extension
1. Install **Axiode** from the VS Code Marketplace or compile from [`vscode-axiode/`](../vscode-axiode):
   ```bash
   cd ../vscode-axiode && npm install && npm run compile
   ```
2. In VS Code, press `Ctrl+Shift+P` (or `Cmd+Shift+P`) and run:
   ```
   Axiode: Api Key
   ```
3. Paste your API key. Real-time coding time will appear in the editor status bar.

### JetBrains Plugin
1. Build the deployable plugin archive:
   ```bash
   cd ../jetbrains-axiode && ./compile.sh
   ```
2. In your JetBrains IDE, go to **Settings > Plugins > Install Plugin from Disk...** and select `jetbrains-axiode/Axiode.zip`.
3. Enter your API key when prompted.

---

## 💳 Pricing & Commercial Model

| Plan | Monthly Price | Included Developers | Telemetry History | Key Capabilities |
|---|---|---|---|---|
| **Basic** | **$149** / mo | Up to 10 Devs | 30 Days | Core telemetry, micro-sessions, live activity feed |
| **Growth** | **$299** / mo | Up to 25 Devs | 90 Days | Priority support, team analytics, unbilled recovery ROI |
| **Scale** | **$499** / mo | Up to 50 Devs | 365 Days | 1-year history, custom report builder, PDF invoices |
| **Enterprise** | **Custom** | Unlimited | Infinite | Dedicated support, SSO / SAML 2.0, custom SLA |

> 🎁 **7-Day Free Trial:** Every new workspace receives an unconstrained 7-day trial capped at 25 developers. At the end of Day 7, the automated Lockout Screen audits all unbilled micro-sessions and off-hours leaks caught during the trial to demonstrate immediate ROI.

---

## 🔒 Security & Compliance

- **Zero Database Exposure at the Edge:** Cloudflare Workers never receive direct SQL credentials; all edge auth is validated via Cloudflare KV.
- **Strict CSP Nonce Injection:** Next.js 16 `proxy.ts` dynamically calculates cryptographic nonces per request to prevent XSS attacks.
- **Redis Sentinel Caching:** Workspace authorization checks are cached in Upstash Redis with negative caching (`none` sentinel) to prevent brute-force database exhaustion.
- **Encrypted Tokens:** NextAuth adapter tokens and sensitive keys are encrypted in PostgreSQL using AES-256-GCM via `lib/auth/token-encryption.ts`.

---

## 📄 License & Intellectual Property

Copyright © 2026 Axiode. All rights reserved.  
The VS Code extension is licensed under the [BSD-3-Clause License](../vscode-axiode/LICENSE). The core SaaS web application and telemetry engine are proprietary software.
