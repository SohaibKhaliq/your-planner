# Your Planner

**A free, open-source life planner for 2027 — built with [Blood](https://blood-lang.org), Anomaly's agent-first systems language.**

[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)
[![Blood 0.0.28](https://img.shields.io/badge/Blood-0.0.28-f43f7f.svg)](https://blood-lang.org)
[![Live demo](https://img.shields.io/badge/live%20demo-planner.sohaibkhaliq.com-ff8a5c.svg)](https://planner.sohaibkhaliq.com)
[![Features: 122](https://img.shields.io/badge/features-122-7c8cf8.svg)](#feature-list-122-with-honest-status)
[![Free forever](https://img.shields.io/badge/free-forever%2C%20no%20card-3ddc97.svg)](#free-forever)

**Live demo — no sign-up, rich demo data instantly:** https://planner.sohaibkhaliq.com

Today · Week · Year · Goals · Balance, plus Review and Settings. **122 features**:
daily plan, Top 3, habits with streaks, water/move/sleep check-ins, a full-year
grid, goals with current/target metrics, a 168-hour life-balance pie, weekly
reviews, ICS/CSV/JSON import-export, a PWA, and 25 skins with a custom skin
builder. The default design is **Plum Evening** — dark plum gradient, hairline
cards, condensed display type (Oswald, SIL OFL, embedded — no CDN), segmented
pill navigation, pink-to-coral accents.

Screenshots: open the live demo above — Today, Year, Goals, and Balance
render exactly as shown there, with demo data, no sign-up.

## Free forever

- **Guest demo** — everything works in your browser, no account, data in
  localStorage. First visit shows rich demo data you can edit or clear.
- **Free account** — sync across devices, email verification and password
  reset by 6-digit email code, account settings (name, password, export,
  delete). **No card, no trial clock, no locked features, no paid tier.**
- **Self-hosted** — the same GPL-3.0 code on your own server, with your own
  PostgreSQL and SMTP. You own the data either way.

## Built with Blood

[Blood](https://github.com/anomalyco/blood) is the systems language from
[Anomaly](https://anoma.ly) — the OpenCode company — built agent-first:
memory-safe without a garbage collector or lifetimes, effects visible in
function signatures, and a self-hosting compiler. It went public in
December 2026 and picked up serious attention fast (10,000+ GitHub stars in
its first days, Hacker News front page). This planner is a real, deployed
Blood application: the whole server — HTTP, accounts, sessions, PostgreSQL
sync, SMTP email, admin dashboard — is Blood, using Blood's own `http`,
`sql.pg`, `tls` and `tls.io` packages.

Honest status: Blood is **early pre-alpha** (pinned here to **0.0.28** in
`package.blood`; no backward compatibility before 1.0, so the pin is
mandatory), and its crypto/TLS are unaudited. That risk is stated plainly
wherever it matters below. The pin, the modular boundaries, and the test
suite are how this project stays safe to run and easy to upgrade.

### Architecture: modular monolith

One Blood binary, strict module boundaries inside. Full detail in
[docs/architecture.md](docs/architecture.md).

| Module | Responsibility |
| --- | --- |
| `main.blood` | Entry point only: wires config, DB pool, HTTP app |
| `src/config.blood` | The only module that reads environment variables |
| `src/types.blood` | Shared shapes that cross module boundaries |
| `src/db.blood` | The only module that writes SQL (repository seam) |
| `src/auth.blood` | Argon2id accounts, sessions, OTP verification/reset |
| `src/otp.blood` | 6-digit code generation/hashing/policy (unit-tested) |
| `src/mail.blood` | Branded email templates + SMTP client over Blood TLS |
| `src/state.blood` | Planner sync with optimistic concurrency |
| `src/http.blood` | Routing, JSON, cookies, CSRF, admin API |
| `src/static.blood` | Serves the `web/` UI assets |
| `web/` | Planner UI (HTML/CSS/JS, zero JS dependencies) + admin page |

Guest mode needs no database. With `DATABASE_URL` set, optional accounts
store one JSONB planner document per user in **PostgreSQL** (official Blood
`sql.pg` driver), synced with version-conflict detection — divergent copies
ask you which to keep, never silently overwrite.

## Quick start

Requires Clang 16+ on Linux x86-64/arm64 (or macOS 15+ Apple Silicon).

```sh
curl -fsSL https://blood-lang.org/install.sh | sh   # or: sh install.sh --version 0.0.28
export PATH="$HOME/.blood/bin:$PATH"
blood --version        # blood 0.0.28
blood test
blood run              # serves http://localhost:8080 (PORT env overrides)
```

Or build the native binary:

```sh
BLOOD_CPU=generic blood build --release -o your-planner-server
PORT=8080 ./your-planner-server
```

### Self-host with Docker

- **Docker Compose (app + PostgreSQL):** `cp .env.example .env`, set a real
  `POSTGRES_PASSWORD` (and SMTP/admin values if you want them), then
  `docker compose up -d --build`.
- **Docker / Coolify / any VPS (guest-only):**
  `docker build -t your-planner . && docker run -p 8080:8080 your-planner`
  (multi-stage build: Blood 0.0.28 compiles the server; the runtime image
  runs the native binary on port 8080. Point your domain at the container
  and enable HTTPS in your proxy — the Blood server itself speaks plain
  HTTP behind it.)

## Accounts, email, and admin

Set `DATABASE_URL` to a PostgreSQL connection string and restart. Tables
(including `users`, `sessions`, `planner_state`, `otp_codes`,
`admin_audit`) are created/migrated automatically and idempotently on
startup. Without `DATABASE_URL` the app runs guest-only and account
endpoints return `503 accounts_disabled`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (accounts + sync) |
| `COOKIE_SECURE=1` | Secure session cookies (production HTTPS) |
| `PUBLIC_URL` | Public base URL, e.g. `https://planner.example.com` |
| `SESSION_DAYS` | Session lifetime (default 30) |
| `ADMIN_EMAILS` | Comma-separated admin emails for `/admin` |
| `SMTP_HOST` / `SMTP_PORT` | Submission server (465 implicit TLS, 587 STARTTLS) |
| `SMTP_USER` / `SMTP_PASS` | SMTP login (never commit real values) |
| `SMTP_FROM` | Sender address, e.g. `planner@example.com` |
| `SMTP_MODE` | Optional: `implicit`, `starttls`, or `plain` |
| `SMTP_CA_FILE` | Optional custom CA PEM (self-hosted mail) |
| `SMTP_ALLOW_PLAIN=1` | Local relays only: allow AUTH without TLS |

**Email (SMTP):** verification codes, password-reset codes, and welcome
mail are sent by a minimal SMTP client written in Blood over Blood's TLS
(`tls`/`tls.io`) — AUTH LOGIN, implicit TLS on 465 or STARTTLS on 587,
branded HTML+text templates. Codes are 6 digits, stored only as SHA-256
hashes, valid 10 minutes, max 5 attempts, 60-second resend cooldown, and
responses never reveal whether an email has an account. If SMTP is not
configured, accounts still work and verification is skipped gracefully.
Example with a self-hosted [Stalwart](https://stalw.art) mail server:
create a mailbox (e.g. `planner@example.com`), then set
`SMTP_HOST=mail.example.com`, `SMTP_PORT=465`, `SMTP_USER=planner@example.com`,
`SMTP_PASS=<mailbox password>`, `SMTP_FROM=planner@example.com`.

**Admin dashboard:** sign in with an email listed in `ADMIN_EMAILS`, then
open `/admin` — user totals (verified, new 7/30 days), active sessions,
planner-data size, searchable/paginated user list, disable/enable, delete,
force password-reset email, mark verified, system health (version, DB,
SMTP configured, uptime), and an audit log of every admin action. Privacy:
the dashboard shows account metadata only — never password hashes, never
planner content. Every admin API is authorized server-side and CSRF-guarded.

**Security, plainly:** Argon2id password hashing, SHA-256-hashed session
tokens and OTP codes, HttpOnly + SameSite=Lax (+Secure) cookies, CSRF
header + Origin guard on mutations, rate limits on login/register/OTP,
generic auth errors (no user enumeration), AUTH never sent over plain SMTP
unless explicitly allowed — but **Blood's crypto and TLS are pre-alpha and
unaudited**, so judge that risk before hosting other people's accounts.
Always serve over HTTPS and set `COOKIE_SECURE=1`.

### Supabase (hosted PostgreSQL)

Supabase is hosted PostgreSQL, so it works as the database with no code
change: **Project Settings → Database → Connection string**, copy the URI,
set it as `DATABASE_URL`. The **pooler** string (port 6543, transaction
mode) is recommended; direct (5432) also works. Add `?sslmode=require`
(or `DB_SSLMODE=require`). Not used: Supabase Auth, Realtime, or Row Level
Security — accounts are this app's own, and no service-role key is ever
needed or accepted. `SUPABASE_URL` is documentation-only.

### Coolify

Create a PostgreSQL resource, then set on the app: `DATABASE_URL` (internal
connection string), `COOKIE_SECURE=1`, `PUBLIC_URL`, `ADMIN_EMAILS`, the
`SMTP_*` values above, and keep `PORT=8080`. Redeploy; migrations run on
startup and `/health` reports `"accounts":true`.

## Skins and customization

25 built-in skins (Plum Evening default), live-preview gallery, custom skin
builder with WCAG AA contrast guard, fonts, radius, density, card and
background styles, per-view accents, auto-by-time, shuffle, and skin
export/import/share codes. Your pick persists and travels with your data
export. Details: features 107–122 below.

## Privacy

No tracking, no analytics. Guest mode stores everything in your browser's
localStorage, auto-saved on every change. Accounts are optional: if you
create one, your planner document syncs to that server's PostgreSQL
database (self-hosted or Supabase, operator's choice). Export/import JSON
to back up or move devices either way. The weekly coach summary is
rule-based and generated locally from your own logs — no AI service is
contacted, and a bring-your-own API key, if you enter one, is never
included in exports or sync.

## Feature list (122) with honest status

Status key: **Built** = working in this repo. Accounts/sync (101) run on the
Blood server + PostgreSQL when `DATABASE_URL` is set; other section N items
are built in the client-side form described, with no third-party integration
behind them.

## A. Today view
1. Live date header (weekday, day, month, year) — **Built**
2. "% of the day lived" live progress bar + hours remaining today — **Built**
3. Day greeting based on time of day — **Built**
4. Today's plan checklist — add, edit, check, delete, reorder items — **Built**
5. Plan item time slots (optional start time per item) — **Built**
6. Plan completion counter (e.g. 3/5 done) + progress ring — **Built**
7. Carry-over: unfinished items can roll to tomorrow — **Built**
8. Quick-add input with Enter key — **Built**
9. Daily focus / top priority of the day (one highlighted item) — **Built**
10. Daily quote / intention line (editable) — **Built**

## B. Habits
11. Unlimited custom habits — add, rename, delete, reorder — **Built**
12. One-tap daily habit ticking — **Built**
13. Habit streaks — current streak and best streak per habit — **Built**
14. Habit completion % for week, month, and year — **Built**
15. Habit categories (health, work, learning, faith, family, custom) — **Built**
16. Habit target frequency (daily / weekdays / X times per week) — **Built**
17. Habit history mini-heatmap per habit — **Built**
18. "Don't break the chain" chain view — **Built**

## C. Health & body
19. Water intake counter (glasses/ml, +/- , daily target) — **Built**
20. Movement log (minutes, type: walk/run/workout/custom) — **Built**
21. Sleep log (hours, bedtime/wake time, sleep quality rating) — **Built**
22. Mood check-in (scale + optional note) — **Built**
23. Energy level check-in — **Built**
24. Weight log with trend line (optional, private) — **Built**
25. Weekly health summary (avg sleep, water, movement, mood) — **Built**

## D. Notes & journal
26. Daily notes (free-form, auto-saved) — **Built**
27. Gratitude line of the day — **Built**
28. Wins of the day list — **Built**
29. Lessons / reflection note — **Built**
30. Search past notes by keyword — **Built**
31. Journal history browser by date — **Built**

## E. Year view
32. Full 2027 grid — "All of 2027, at once" (365 days) — **Built**
33. Today ringed/highlighted; past vs future days distinguished — **Built**
34. Days shown up lighting (any check-in lights the day) — **Built**
35. Intensity heatmap (more done = deeper color) — **Built**
36. Key dates — add/edit/delete, label + category + color — **Built**
37. Countdown to next key date — **Built**
38. Year progress: % elapsed, days passed, days remaining — **Built**
39. Month labels and month jump navigation — **Built**
40. Click any day to view/edit that day's log — **Built**
41. Year stats: days shown up, habit ticks, plan items completed, key dates count — **Built**
42. Quarters view (Q1–Q4 progress) — **Built**

## F. Goals
43. Three focus goals (editable; add/remove goals supported) — **Built**
44. Goal title, category, description/why — **Built**
45. Target date + days remaining countdown — **Built**
46. Progress % slider + numeric input, progress bar — **Built**
47. Milestones per goal (sub-targets with dates, checkable) — **Built**
48. Catch-up plan field (what to do when behind) — **Built**
49. Recommended next actions list per goal — **Built**
50. Pace indicator: ahead / on pace / behind vs time elapsed — **Built**
51. Goal status: active, paused, achieved, dropped — **Built**
52. Achieved celebration state + date achieved — **Built**
53. Goal history log (progress changes over time) — **Built**

## G. Balance
54. Life areas: Health, Family, Growth, Fun and travel, Money, Calm mind (+ custom areas) — **Built**
55. Donut/pie chart of life-area balance, live updating — **Built**
56. Weekly hours allocation per area (sliders + number inputs) — **Built**
57. Fixed hours: sleep, work, chores/commute — **Built**
58. Spare-hours headline: "This life fits, with X hours to spare" — **Built**
59. Over-allocation warning (>168h/week) and under-allocation hint — **Built**
60. Ideal vs actual balance comparison — **Built**
61. Balance presets (balanced, career push, recovery, family first) — **Built**

## H. Reviews & insights
62. Weekly review page (wins, misses, next week focus) — **Built**
63. Monthly review page (goals progress, habit %, health averages) — **Built**
64. Year-in-review summary generator — **Built**
65. Insights cards (best habit, most consistent day of week, mood vs sleep correlation hint) — **Built**
66. Charts: habit completion by week, mood trend, sleep trend, goal progress trend — **Built**

## I. Reminders & routines
67. Morning routine checklist template — **Built**
68. Evening shutdown checklist template — **Built**
69. In-page reminder banners (check-in not done today) — **Built**
70. Browser notifications opt-in (where supported) — **Built**
71. Weekly review reminder day setting — **Built**

## J. Data & privacy
72. Guest mode 100% client-side, localStorage persistence, auto-save on every change — **Built**
73. Export all data as JSON (backup) — **Built**
74. Import JSON (restore / move device), with validation — **Built**
75. Export CSV (habits, day logs, goals) — **Built**
76. Print / save-as-PDF friendly views — **Built**
77. Reset options: reset today, reset year, factory reset (with confirmation) — **Built**
78. Optional account, no tracking, no analytics, no personal data in public code — **Built**
79. Offline use after first load (static app; PWA-ready) — **Built**

## K. Customization
80. Editable planner title and owner name — **Built**
81. Dark mode + light mode (system preference aware) — **Built**
82. Accent color themes — **Built**
83. Week starts on Monday/Sunday setting — **Built**
84. Date format and 12h/24h time settings — **Built**
85. Units: ml/glasses, kg/lb, km/miles — **Built**
86. Show/hide sections per view — **Built**
87. Language-ready structure (i18n strings in one place) — **Built**

## L. Design & accessibility
88. Responsive: phone bottom tab bar, tablet, desktop sidebar/top nav — **Built**
89. WCAG AA contrast in both themes — **Built**
90. Full keyboard operation + visible focus states — **Built**
91. Screen-reader labels on all controls and charts (text equivalents) — **Built**
92. Reduced-motion respect — **Built**
93. No emojis in UI; clean SVG/text icons — **Built**
94. Fast: zero JS dependencies, no frontend build step, instant load, no layout shift — **Built**

## M. Open source & deployment
95. GPL-3.0 license (derivatives stay open source) — **Built**
96. Vanilla HTML/CSS/JS frontend + Blood server — fork and self-host — **Built**
97. Self-host guides: GitHub Pages, Netlify, Vercel, Docker/nginx, own VPS/Coolify — **Built**
98. README with screenshots, feature list, setup, contribution guide — **Built:** feature list, setup, contribution guide (CONTRIBUTING.md). Screenshots on the live demo (binary images are not in this repo).
99. Live demo at planner.sohaibkhaliq.com — **Built**
100. Semantic versioning + changelog — **Built**

## N. Future roadmap (post-v1, needs backend/accounts)
101. Optional account + cross-device sync — **Built:** Argon2id accounts + sessions, email verification + password reset by SMTP code, account settings, admin dashboard, PostgreSQL (incl. Supabase) JSONB state sync with version conflicts, guest mode unchanged. Export/import JSON also remains.
102. Google Calendar / ICS import-export for key dates — **Built:** ICS export of key dates + goal targets, ICS import into key dates. No live Google Calendar connection.
103. Shared goals / accountability partner view — **Built:** copyable/downloadable read-only progress summary text. No hosted shared page.
104. AI weekly coach summary (bring your own API key) — **Built (honest form):** rule-based weekly coach summary from your real logged data, generated locally; optional bring-your-own API key field stored locally. No AI service is called.
105. Native mobile wrapper (PWA install first) — **Built:** PWA manifest + service worker offline cache + install prompt. No native store app.
106. Integrations: fitness trackers, habit APIs — **Built:** fitness CSV import (date + minutes/distance/weight/sleep columns). No live tracker API connection.

## O. Skins & customization (added on request)
107. Skin gallery with many built-in skins (at least 20): plum evening (the default), light, dark, midnight, forest, ocean, sunset, rose, lavender, sand, mono, neon, pastel, emerald, crimson, amber, slate, mint, peach, violet, coffee, arctic, desert, royal, candy — **Built**
108. One-tap skin switching with live preview thumbnails — **Built**
109. Each skin defines: background, surface/card, accent, text, muted, border, chart palette, heatmap colors — **Built**
110. Custom skin builder: pick accent/background/surface/text colors with color inputs — **Built**
111. Font choices (system, serif, rounded, mono, condensed) with size scale — **Built**
112. Corner radius control (sharp to fully rounded) — **Built**
113. Density control (compact / comfortable / spacious) — **Built**
114. Card style: flat, bordered, shadow, glass — **Built**
115. Background styles: solid, gradient, subtle pattern — **Built**
116. Save unlimited custom skins with names; rename/delete/duplicate — **Built**
117. Export/import skin as JSON; share skin via copyable code/link params — **Built**
118. Random skin shuffle button — **Built**
119. Auto skin by time of day (optional schedule) — **Built**
120. Contrast guard: warn/fix when custom colors fail WCAG AA — **Built**
121. Per-view accent overrides (Today/Year/Goals/Balance colors) — **Built**
122. Customization settings persist and export/import with planner data — **Built**

## Tech

Blood 0.0.28 modular monolith (official `http`, `sql.pg`, `tls`, `tls.io`
packages) + vanilla HTML/CSS/JS frontend, zero JS dependencies.
PostgreSQL/Supabase for optional accounts, SMTP for email codes. PWA
(installable, offline after first load), keyboard operable,
dark/light/system themes, 25 built-in skins plus a custom skin builder
with WCAG AA contrast guard. Keywords: blood, blood-lang, anomaly,
opencode, planner, productivity, habits, goals, self-hosted, pwa,
postgresql.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Changes are recorded in
[CHANGELOG.md](CHANGELOG.md) (Semantic Versioning).

## License

Copyright (C) 2026 Sohaib Khaliq

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, version 3 of the License. See [LICENSE](LICENSE) for the full text.
