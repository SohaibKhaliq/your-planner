This is a Blood package (`package.blood` + `.blood` files).
Run `blood guide` for syntax/laws, `blood guide std` for typed stdlib signatures, and `blood guide list` for all topics.
Run `blood check` and `blood test` after edits (both auto-sync disk).

Modular monolith: `main.blood` wires modules in `src/` (config, types, db,
auth, state, http/web, static). Only `src/db.blood` writes SQL; only
`src/config.blood` reads env. See `docs/architecture.md`.
