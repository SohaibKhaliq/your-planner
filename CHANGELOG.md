# Changelog

All notable changes to Your Planner are documented here.
This project follows [Semantic Versioning](https://semver.org).

## [1.3.0] - 2026-12-31

- Free SaaS launch: "Free forever, no card" clarity in the demo banner,
  account card, Settings pricing card, and footer. Guest demo stays.
- Guest first visit now shows rich demo data (plan, Top 3, habit streaks
  23/41/12/6, goals with metrics, key dates, balance, journal) with a
  Demo data banner, Start blank / Keep exploring, and Restore demo /
  Start blank in Settings. Existing saved data is never overwritten.
- Email verification and password reset by 6-digit code over SMTP
  (Blood TLS, implicit 465 / STARTTLS 587, branded HTML+text templates,
  hashed codes, 10-minute expiry, attempt and resend limits, no user
  enumeration). Welcome email on verification. Without SMTP, accounts
  work and verification is skipped gracefully.
- Account settings: display name, verified status + resend, change
  password, export data, delete account.
- Admin dashboard at `/admin` (ADMIN_EMAILS): stats, searchable user
  list, disable/enable/delete/reset/verify, system health, audit log.
  Metadata only — never password hashes or planner content.
- Feature audit fixes: frequency-aware habit streaks, multiple key dates
  on one day, month-label jump navigation, goal catch-up/next actions on
  cards, metric history and guards, ICS unfolding/unescaping/validation
  and no goal-event re-import, quoted-CSV fitness import with date
  validation, stricter backup validation, BYO API key no longer exported
  or synced, complete reset coverage, theme/accent settings apply,
  shared-skin de-duplication, contrast guard includes muted text,
  notification de-duplication, duplicate balance-area guard.
- README overhaul for Blood discovery; `/api/features` reports 25 skins.

## [1.2.1] - 2026-12-31

- Exactness polish against the reference design: default wordmark is
  "Your Planner" (still editable), the orb is a marbled iridescent world
  in a fine tick ring (slow swirl + breathing, no sun-like arc), clean
  rows (actions on hover/focus, ⋯ on touch), collapsed add forms,
  part-filled water glass, move ring, slim sleep/check-in bars, true
  dot-matrix LED countdowns, category line icons in the year legend,
  goal cards, and Balance check, and a per-area Balance check with an
  always-actionable One small shift.
- Goals gain optional current/target/unit metric fields (backward
  compatible), so cards can read "42 / 120 training runs" with a
  remaining/pace footer; percent remains the fallback.
- Premium motion throughout: sliding nav pill, view/card stagger,
  count-ups, growing bars, staggered year cells with glow pulse,
  animated pie morph while sliding, checkbox draw + strikethrough
  sweep, hover lifts, Play my year transitions. All motion respects
  prefers-reduced-motion and uses transform/opacity where possible.
- Greeting uses your name from Settings (or your account display name).

## [1.2.0] - 2026-12-31

- New default design, "Plum Evening": dark plum gradient, hairline cards,
  condensed display type (Oswald, SIL OFL, embedded — no CDN), segmented
  pill navigation (Today · Week · Year · Goals · Balance), gradient
  "Play my year", iridescent orb with percent of today lived, LED
  countdowns, category-filled year grid, solid balance pie with sliders.
- New Week view, Top 3, One line a day, Clear your head brain dump,
  month-by-month goal focuses, Balance check and One small shift.
- The default skin is now Plum Evening (25 built-in skins). A skin you
  picked yourself is kept; only the untouched old default changes.
- All 122 features, accounts, and sync are unchanged functionally.

## [1.1.0] - 2026-12-31

- Re-architected the Blood server as a modular monolith (`src/`: config,
  types, db, auth, state, web/http, static; thin `main.blood` entry).
  See docs/architecture.md.
- Optional accounts + cross-device sync on PostgreSQL (official Blood
  `sql.pg` driver; Supabase works as hosted Postgres via `DATABASE_URL`):
  Argon2id passwords, hashed session tokens, CSRF guard, rate limiting,
  JSONB planner state with optimistic-concurrency version conflicts.
  Guest mode is unchanged and needs no database.
- Account UI in Settings with sync status and keep-server/keep-device
  choice when copies diverge; nothing is overwritten silently.
- docker-compose.yml (app + PostgreSQL), .env.example, Coolify/Supabase
  setup documented in README.
- Dockerfile build fix: install `git` in the build stage (Blood resolves
  package.lock through git).

## [1.0.0] - 2026-12-31

First public release.

- Today view: live day progress, plan checklist with time slots and carry-over,
  top priority, editable intention, habits with streaks/categories/frequency/
  heatmaps, health logging (water, movement, sleep, mood, energy, weight),
  journal (notes, gratitude, wins, lessons, search, history), routines.
- Year view: full 2027 intensity grid, key dates with categories/colors,
  countdown, month jump, click-a-day editing, quarters, year stats.
- Goals: editable goals with milestones, pace indicator, status, achieved
  state, progress history.
- Balance: donut chart, weekly hours, fixed hours, spare-hours headline,
  ideal vs actual, presets, custom life areas.
- Review: weekly/monthly reviews, insights, charts, rule-based weekly coach
  summary, year-in-review shareable summary.
- Data: localStorage persistence, JSON export/import, CSV export, ICS
  export/import, fitness CSV import, print styles, reset options,
  bring-your-own sync endpoint (no built-in cloud).
- Customization: dark/light/system theme, accent themes, week start,
  time format, units, show/hide sections.
- PWA: installable, offline after first load.
- GPL-3.0 license. Zero dependencies, no build step.
