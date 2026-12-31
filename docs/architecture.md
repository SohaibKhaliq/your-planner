# Your Planner architecture

Your Planner is a **modular monolith**: one Blood binary, one deployable,
with strict module boundaries inside. Each module is a Blood namespace in
`src/`; modules talk through the shared types in `src/types.blood` and
through each other's public functions only — never through internals.

## Modules

```
                 ┌────────────────────────────────────────────┐
   Browser ────► │ web (src/http.blood)                       │
   (web/ UI)     │ routing · JSON · cookies · CSRF · headers  │
                 └──────┬───────────────┬──────────────┬──────┘
                        │               │              │
                 ┌──────▼─────┐  ┌──────▼─────┐  ┌─────▼──────┐
                 │ auth       │  │ state      │  │ static     │
                 │ register   │  │ get/put    │  │ web/ files │
                 │ login      │  │ versioning │  └────────────┘
                 │ sessions   │  └──────┬─────┘
                 └──────┬─────┘         │
                        │               │
                 ┌──────▼───────────────▼──────┐
                 │ db (src/db.blood)           │  repository seam:
                 │ all SQL lives here          │  only module that
                 └──────────────┬──────────────┘  knows the driver
                                │ sql.Db service
                 ┌──────────────▼──────────────┐
                 │ sql.pg pool ──► PostgreSQL  │  (self-hosted, Coolify,
                 └─────────────────────────────┘   or Supabase)
   config (src/config.blood): env → Config, read once in main.blood
   types  (src/types.blood):  User, StateDoc, Outcome, validation
   main.blood: entry point only — wires config + pool + web.App
```

| Module | Namespace | Responsibility | Depends on |
| --- | --- | --- | --- |
| Entry | `your_planner` (`main.blood`) | Wire config, pool, HTTP app; run migrations | config, db, web |
| Config | `your_planner.config` | Read env once into a `Config` value | — |
| Types | `your_planner.types` | Shared shapes (`User`, `StateDoc`, `Outcome`), email/password validation | — |
| DB | `your_planner.db` | All SQL: migrations, users, sessions, state, attempt counters | types, `sql.Db` |
| Auth | `your_planner.auth` | Argon2id hashing, register/login/logout, session tokens, rate limits | db, types |
| State | `your_planner.state` | Planner document get/put, optimistic concurrency, JSON validation | db, types |
| Web | `your_planner.web` (`src/http.blood`) | Routes, JSON mapping, session cookie, CSRF guard, security headers | auth, state, static, config, types |
| Static | `your_planner.static` | Serve `web/` assets with content types | — |

Rules that keep the monolith modular:

- **Only `db` writes SQL** and only `db` knows which database engine is
  underneath. The driver is injected as Blood's `sql.Db` service; today
  `main.blood` provides `sql.pg.Pooled` (PostgreSQL). Replacing the engine
  later means providing a different `sql.Db` layer and adjusting SQL
  dialect inside `db` — auth/state/web do not change.
- **Only `config` reads environment variables.** Everything else receives
  a `Config` value.
- **Auth and state know nothing about HTTP** (no cookies, no status
  codes); they return `Outcome` values that `web` maps to HTTP.
- **Guest mode is a first-class path:** with no `DATABASE_URL`, account
  endpoints return `503 accounts_disabled` and the planner runs fully
  client-side from `localStorage`, exactly as v1.0 did.

## Database schema

Created idempotently on startup (`CREATE TABLE IF NOT EXISTS` in
`db.migrate`); no separate migration tool to run.

```sql
users          (id BIGSERIAL PK, email TEXT UNIQUE,          -- stored lower-cased
                password_hash TEXT,                          -- Argon2id PHC-style string
                display_name TEXT, created_at TIMESTAMPTZ)
sessions       (token_hash TEXT PK,                          -- SHA-256 of the cookie token
                user_id BIGINT FK → users ON DELETE CASCADE,
                expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ)
planner_state  (user_id BIGINT PK FK → users ON DELETE CASCADE,
                state_json JSONB, version INT, updated_at TIMESTAMPTZ)
auth_attempts  (attempt_key TEXT PK, window_start TIMESTAMPTZ, attempts INT)
```

The planner document is stored as one JSONB document per user — the same
shape the UI keeps in `localStorage` — with an integer `version` for
optimistic concurrency: `PUT /api/state` must name the version it based
its edit on, and a stale write gets `409 version_conflict` instead of
silently overwriting another device's changes.

## Request flow (sync)

1. Browser loads the UI; `GET /api/auth/me` decides guest vs signed-in.
2. Signed in: `GET /api/state` fetches `{version, state}`. If the device
   and the account both hold different data, the UI asks which copy to
   keep — it never overwrites silently.
3. Every local change saves to `localStorage` immediately and schedules a
   debounced `PUT /api/state` with the current version; the sync status
   line in Settings → Account shows synced / syncing / offline / conflict.

## Security notes

- Passwords: Argon2id (`std.crypto`, 64 MiB, t=3, p=1, 16-byte random
  salt), stored as `argon2id$v=19$m=…,t=…,p=…$salt$hash`. Unknown-email
  logins run a dummy Argon2id so timing does not enumerate accounts.
- Sessions: 32 random bytes, only the SHA-256 hash is stored; cookie is
  `HttpOnly; SameSite=Lax` plus `Secure` when `COOKIE_SECURE=1`, when
  `PUBLIC_URL` is https, or behind an https `X-Forwarded-Proto` proxy.
- CSRF: mutations require the `X-Your-Planner: 1` header (which a
  cross-site form cannot set) and, when `Origin` is sent, an Origin/Host
  match.
- Rate limits: login 10 / register 5 attempts per email per 15 minutes
  (`auth_attempts` table, so it works across instances).
- **Blood's crypto/TLS are pre-alpha and unaudited** (Argon2id, SHA-256,
  SCRAM and TLS all come from Blood). This is stated plainly so operators
  can judge the risk; see the README.

## Deployment topology

- **Coolify:** one app from this repo's `Dockerfile` (port 8080, HTTPS
  domain) + one PostgreSQL database resource; set `DATABASE_URL` from the
  database's internal connection string and `COOKIE_SECURE=1` on the app.
- **Supabase:** point `DATABASE_URL` at the Supabase Postgres connection
  string instead (pooler or direct) — no other change. Supabase Auth and
  Realtime are not used; accounts are this app's own. See README.
- **Docker Compose:** `docker-compose.yml` runs app + `postgres:16` with a
  named volume and healthcheck.
- **Guest-only:** run the binary/container with no database env at all.

## Environment

| Variable | Required | Meaning |
| --- | --- | --- |
| `PORT` | no (8080) | HTTP listen port |
| `DATABASE_URL` | for accounts | `postgres://user:password@host:port/db` (Postgres or Supabase) |
| `PGHOST`/`PGPORT`/`PGDATABASE`/`PGUSER`/`PGPASSWORD` | alt. | Connection parts if no `DATABASE_URL` |
| `POSTGRES_HOST`/`POSTGRES_PORT`/`POSTGRES_DB`/`POSTGRES_USER`/`POSTGRES_PASSWORD` | alt. | Coolify Postgres naming, same purpose |
| `DB_SSLMODE` / `PGSSLMODE` | no | Appended as `sslmode=` when the URL has none (`require` for Supabase) |
| `COOKIE_SECURE` | production | `1` to always set the `Secure` cookie flag |
| `PUBLIC_URL` | no | `https://…` also enables `Secure` cookies |
| `SESSION_DAYS` | no (30) | Session lifetime |
| `SUPABASE_URL` | no | Informational only; no service-role key is ever used |


## v1.3.0 additions

- `src/otp.blood` — 6-digit email codes: generation, SHA-256 hashing bound
  to email+purpose, 10-minute expiry, 5-attempt cap, 60s resend cooldown.
  Plaintext codes exist only in the email and user input; never logged.
- `src/mail.blood` — branded HTML+text templates and a minimal SMTP
  submission client over Blood TLS (`tls`/`tls.io`): implicit TLS (465),
  STARTTLS (587), AUTH LOGIN never over plain connections unless the
  operator sets `SMTP_ALLOW_PLAIN=1` (local relays). No SMTP configured
  means accounts work with verification skipped.
- Admin: `/admin` page + `/api/admin/*` (stats, user list/search/paginate,
  detail, disable/enable/delete/reset/verify, audit log). Authorization is
  server-side on every call (`ADMIN_EMAILS` or `users.role = 'admin'`),
  mutations are CSRF-guarded, and responses contain metadata only — never
  password hashes or planner content.
- Migrations stay idempotent: `users` gains `email_verified_at`,
  `disabled_at`, `role`; new `otp_codes` and `admin_audit` tables.
