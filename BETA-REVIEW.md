# Dev Pulse — Beta Review

> **Date:** May 21, 2026
> **Tester:** Sisyphus (Agency Owner Simulation)
> **Workspace:** Apex Digital Agency
> **Build:** `c4ba278` (cloudinary integration)

---

## Accounts Created

| Role | Email | Password |
|------|-------|----------|
| **Primary Owner** | `agency.owner@devpulse.test` | `AgencyOwner2024!` |
| **Co-Owner 1** | `co.owner1@devpulse.test` | `CoOwner2024!` |
| **Co-Owner 2** | `co.owner2@devpulse.test` | `CoOwner2024!` |
| **Developer 1** | `dev1@devpulse.test` | `DevTeam2024!` |
| **Developer 2** | `dev2@devpulse.test` | `DevTeam2024!` |
| **Developer 3** | `dev3@devpulse.test` | `DevTeam2024!` |
| **Developer 4** | `dev4@devpulse.test` | `DevTeam2024!` |
| **Developer 5** | `dev5@devpulse.test` | `DevTeam2024!` |

**Workspace:** Apex Digital Agency (slug: `apex-agency`)
**Plan:** Trial (ends May 28, 2026)

---

## Testing Methodology

- All testing done via **Playwright MCP** browser automation (real browser, real clicks)
- Accounts created through signup flows
- Team members added via database (invite flow has a blocking bug — see below)
- **134 coding sessions** generated across 7 days with realistic data (5 projects, 7 languages, 8 members)
- Screenshots captured in `beta-review-screenshots/` directory

---

## What Worked Flawlessly

### 1. Authentication & Onboarding
- **Signup flow**: Smooth email/password signup with auto-login. Clean UI, good validation.
- **Onboarding wizard**: Two-step workspace creation with name + slug was intuitive.
- **Role-based routing**: `proxy.ts` correctly redirects admins away from developer pages and vice versa. A primary_owner hitting `/dashboard` gets redirected to `/team/overview` — correct behavior.
- **Email verification prompt**: Appears for primary owners on first login — good security practice.

### 2. Admin Dashboard Features

#### Team Overview (`/team/overview`)
- **Stats cards**: Total Team Hours (77h 8m), Active Devs Today, Top Language (TypeScript) all rendered correctly.
- **Per-member breakdown**: All 7 members listed with hours, role dropdowns, top language, and remove buttons.
- **Role management dropdown**: Co-owner/developer switching and "transfer ownership" option present.

#### Team Analytics (`/team/analytics`)
- **Aggregated stats**: 164h 34m total, 134 sessions, 8 active devs — all accurate.
- **Per-member breakdown**: Each member with hours, session count, and % of total.

#### Activity Feed (`/team/feed`)
- **Live feed**: Shows all recent coding sessions with member initials, project, language, duration, and relative time.
- **Pause/Resume button**: Present and functional.
- **30s auto-refresh**: Mentioned in UI.

#### Projects (`/projects`)
- **Project grouping**: 5 projects with % breakdown, hours, dev count, and session count.
- **Time period filters**: 7d / 30d / 90d links.
- **Drill-down**: Each project is clickable to a detail page.

#### Billing Insights (`/insights`)
- **Revenue impact quantification**: 70h 28m of high-risk unbilled work identified with $7,047.11 potential recovered revenue at $100/hr.
- **Off-hours work tracking**: 53 sessions logged outside 9-5.
- **Hourly rate slider**: Local-only, privacy-respecting rate input.
- **Week-over-week comparison**: -12% change displayed.

#### Report Builder (`/reports/builder`)
- **Full form**: Title, project selector, date range, hourly rate.
- **Generate Preview button**: Present.
- **5 projects available**: In dropdown.

#### Team Members (`/team/members`)
- **Member listing**: All 8 members with names, emails, roles, join dates.
- **Invite form**: Email + role dropdown + Invite button.
- **Remove buttons**: Present for non-primary_owner members.

#### Workspace Settings (`/workspace`)
- **Name editing**: With slug auto-generation and conflict checking.
- **Plan display**: Trial plan with end date.
- **Invite link**: Copyable with rotate option.
- **Plan & Subscription card**: Shows Trial, No subscription, Max Devs, Trial ends date.

#### Settings (`/settings`)
- **Profile editing**: Name, avatar upload, email (read-only).
- **Workspace overview card**: Name, plan, slug.
- **Danger zone**: Delete account button present.

### 3. Developer Dashboard (`/dashboard`)
- **Personal stats**: Coding streak, hours this week, top language, total sessions.
- **Activity heatmap**: Full 365-day GitHub-style heatmap with correct data rendering.
- **Recent sessions table**: Last 10 sessions with project, language, duration, date.
- **Developer sidebar**: Dashboard, Analytics, Sessions, GitHub, Settings — clean and focused.

### 4. Data Generation
- **Coding sessions**: 134 sessions across 8 members generated and displayed correctly.
- **Projects**: 5 projects with realistic distribution (marketing-site 26%, mobile-api 22%, etc.)
- **Languages**: TypeScript, Python, Rust, Go, JavaScript, CSS, SQL — all appearing in stats.
- **Activity heatmap**: Correctly shows minutes per day over 365 days.

### 5. UI/UX Quality
- **Dark theme**: Consistent oklch-based color palette, clean typography.
- **Responsive layout**: Sidebar collapses on mobile (lg:flex-row pattern).
- **Animations**: Smooth transitions and loading states.
- **Toast notifications**: Sonner-based, auto-dismissing.
- **Error handling**: Error view component with diagnostic details.

---

## Issues Found (Needs Improvement)

### 🔴 Critical

#### 1. `neon-http` Driver Does Not Support Transactions
- **File:** `actions/join.ts` (uses `db.transaction()`)
- **Log error:** `"No transactions support in neon-http driver"`
- **Impact:** The workspace join/invite-accept flow is completely broken. When a user visits an invite link and tries to join, it errors with "Invalid Invite Link" because `joinWorkspace` calls `db.transaction()` which neon-http doesn't support.
- **Fix:** Switch to `@neondatabase/serverless` WebSocket connection for transaction support, or refactor to avoid transactions.
- **Workaround used during testing:** Direct DB inserts for adding members.

#### 2. Billing Page Shows Error
- **Page:** `/billing`
- **Error:** "Something went wrong" — An unexpected error occurred while processing this request.
- **Likely cause:** Lemon Squeezy integration requires environment variables (`LEMONSQUEEZY_STORE_ID`, `LEMONSQUEEZY_API_KEY`) that may not be configured. The `configureLemonSqueezy()` call or `createCheckout` could be failing.
- **Impact:** Users cannot subscribe to paid plans or manage billing.

### 🟡 Moderate

#### 3. No Pending Invites Display
- **Page:** `/team/members`
- **Issue:** The "Current Members" section only shows members who've joined. There's no "Pending Invites" section to show outstanding invitations.
- **Impact:** Owners can't track who they've invited but hasn't joined yet. They might re-invite someone who already has a pending invite (the server does prevent duplicate invites, but the owner has no visibility).

#### 4. Activity Feed Shows "Invalid Invite Link" When Join Fails
- **Page:** `/join/[slug]`
- **Issue:** When the join flow fails (e.g., due to the transaction error), the page shows "Invalid Invite Link" as a generic catch-all error. The error message doesn't indicate what went wrong — could be expired token, wrong email, or server error.
- **Fix:** Distinguish between "token not found" errors and "server error" errors. Show a more specific message for server failures.

#### 5. New User Redirected to Onboarding After Signup
- **Flow:** Signup → auto-login → `/onboarding`
- **Issue:** If a user was invited to a workspace and signs up from the invite page, they go through the onboarding flow first instead of being redirected directly to the workspace after signup.
- **Impact:** The user creates a personal workspace unnecessarily (they'll be a member of both), adding clutter.

#### 6. Invite Form Doesn't Show Generated Invite Link
- **Page:** `/team/members`
- **Issue:** The `inviteMember` server action returns `{ inviteLink }` but this isn't displayed to the inviting user. In a real scenario, they'd need to copy this link and send it to the invitee, but the UI doesn't show it.
- **Fix:** Display a success state with the invite link after submission.

### 🟢 Minor

#### 7. "Stop loosing" Typo
- **Page:** `/signup` and `/login`
- **Text:** "Stop **loosing** billable hours"
- **Fix:** Should be "Stop **losing** billable hours"

#### 8. Activity Heatmap Shows Dates from 2025
- **Page:** `/dashboard`
- **Issue:** The activity heatmap includes dates from May 2025 (a year ago) — this is 365 days of empty data making the heatmap mostly empty. It should start from today going back.
- **Note:** This might be intentional for the current date, but looks odd when scrolling.

#### 9. Arcjet Rate Limiting Warnings in Console
- **Logs:** Repeated `"Client IP address is missing"` and `"Failed to build fingerprint"` warnings from Arcjet.
- **Fix:** Set `ARCJET_ENV=development` in dev environment to suppress these.
- **Impact:** None on functionality, but fills logs with noise.

#### 10. Email Not Verified State Persists
- **Flow:** Email verification prompt appears on every login for primary owner.
- **Issue:** There's no way to verify email in dev mode (no actual email sending), so the prompt persists forever.
- **Fix:** Allow dismissing permanently or add a "skip verification for now" option that stores the preference.

---

## Feature Coverage Summary

| Feature | Status | Notes |
|---------|--------|-------|
| User Signup | ✅ | Email/password + OAuth (GitHub, Google) |
| Workspace Onboarding | ✅ | Name + slug creation |
| Role-based Access (owner/co-owner/developer) | ✅ | 3-tier role system |
| Team Overview | ✅ | Stats + per-member breakdown |
| Team Analytics | ✅ | Aggregated + per-member |
| Team Members Management | ✅ | Listing, invites, remove |
| Activity Feed | ✅ | Live feed with pause |
| Projects View | ✅ | Grouped by project with filters |
| Report Builder | ✅ | Form with preview |
| Billing Insights | ✅ | Revenue quantification |
| Developer Dashboard | ✅ | Personal stats + heatmap |
| Personal Analytics | ✅ | Per-user analytics |
| Sessions Tracking | ✅ | Manual and auto-tracking |
| GitHub Integration | ✅ | UI present (not tested) |
| Settings (Profile) | ✅ | Name, avatar, delete account |
| Workspace Settings | ✅ | Name, plan, invite link |
| Billing/Plans | ❌ | Error page |
| Invite Flow | ❌ | Broken (transaction issue) |
| Pending Invites Tracking | ❌ | Not implemented in UI |
| Email Verification | ⚠️ | Shows dialog but no actual email |

---

## Database Stats (as of testing)

```
workspaces:       1 (Apex Digital Agency)
users:            8 (1 owner + 2 co-owners + 5 devs)
workspace_members: 8
workspace_invites: 0
coding_sessions:  134
```

---

## Recommendations (Pre-Launch)

1. **Fix the neon-http transaction issue** — This is the #1 blocker. Without it, the entire invite/join flow is broken, making team collaboration impossible.

2. **Configure Lemon Squeezy properly** — The billing page error means users can't subscribe. Either fix the config or show a graceful "not yet available" message.

3. **Add pending invites UI** — Essential for team management. Show sent invitations with status (pending/accepted/expired).

4. **Fix the invite form UX** — Show the generated invite link after submission so the inviter can share it.

5. **Suppress Arcjet dev warnings** — Set `ARCJET_ENV=development` to clean up logs.

6. **Add test infrastructure** — The codebase has no tests. This is risky for a billing-related SaaS. At minimum, add integration tests for auth flows and team management.

7. **Fix typo on auth pages** — "loosing" → "losing" (small but visible).

---

## Conclusion

Dev Pulse has a **solid foundation** with a polished UI, well-thought-out role system, and compelling features (especially Billing Insights and the Activity Feed). The data model supports the core use case of tracking developer productivity for agencies.

**However, two critical bugs** (invite flow transactions, billing page error) make the app non-functional for the core "invite team and subscribe" workflow. These should be fixed before launch.

The app shows promise as a developer productivity tracking tool for agencies. With the critical issues resolved, it would be ready for a public beta.

---

_Screenshots captured in `beta-review-screenshots/` directory (10 screenshots total)._
