# `@encore/db`

Drizzle schema, migrations, and RLS policies for Encore (Neon Postgres).

## Tables

`sessions` (play), `users` (`role`, `is_beta_tester`), `plays`, `streaks`, `puzzle_pool`, `daily_index`, `glyph_daily_overrides`, Better Auth `auth_*`, staff `admin_audit` / `email_events` / `contact_submissions` / `contact_notify_emails`, first-party `analytics_*`, signed-in `user_catalogue_progress` / `user_play_states`, leaderboards (`leaderboard_*`, `friendships`), and Summit battles: `battle_results` (every finished battle with its server-computed score and journal), `leaderboard_battle_daily` / `leaderboard_battle_season` and `battle_daily_stats` (migration `0016_summit_battle.sql`), plus staff `summit_daily_overrides` (migration `0017_summit_v11.sql`, which also adds `lead_wins` / `turns_total` to the day stats), and `user_badges` with `coached` flags on `battle_results` / `leaderboard_battle_daily` (migration `0018_summit_v12.sql`). Migration `0019_summit_v2.sql` adds `difficulty` to `battle_results`, `leaderboard_battle_daily`, `leaderboard_battle_season` and `battle_daily_stats` (boards, seasons and day stats are keyed by it), relaxes the `red_kos` bound to 42 for gauntlets, and adds server-verification columns `verify_status` / `verify_note` / `verified_at` to `battle_results` (written on the owner pool only).

Summit day stats are written only by `record_battle_daily_stats(play_id)` (SECURITY DEFINER): it counts the current session's own official battle once and the play role has no write grant on the stats table. Postgres reserves `left`, so the column is `mons_left` (the API field is `left`).

## Dual path + RLS

| Path     | How                                          | Tables                     |
| -------- | -------------------------------------------- | -------------------------- |
| Play     | `withRls` → `encore_app` + session/user GUCs | play tables + self `users` |
| Identity | Owner pool (Better Auth / role ops)          | `users`, `auth_*`          |

Policies: [`sql/rls/policies.sql`](sql/rls/policies.sql) (applied on every migrate). Cursor map: [`.cursor/rules/encore-db.mdc`](../../.cursor/rules/encore-db.mdc).

## Schema map

```mermaid
erDiagram
  users ||--o{ auth_session : has
  users ||--o{ auth_account : has
  users ||--o{ sessions : "claims"
  users ||--o{ plays : "owns"
  users ||--o{ streaks : "owns"
  sessions ||--o{ plays : "has"
  sessions ||--o{ streaks : "has"
  puzzle_pool ||--o{ daily_index : "indexes"

  users {
    uuid id PK
    text email UK
    boolean email_verified
    text role "user|admin|developer"
    boolean is_beta_tester
    text name
  }

  auth_session {
    uuid id PK
    text token UK
    uuid user_id FK
  }

  auth_account {
    uuid id PK
    uuid user_id FK
    text password "secret"
  }

  auth_verification {
    uuid id PK
    text value "secret"
  }

  sessions {
    uuid id PK
    uuid user_id FK
  }

  plays {
    uuid id PK
    uuid session_id FK
    uuid user_id FK
    text game_id
  }

  streaks {
    uuid id PK
    uuid session_id FK
    uuid user_id FK
  }

  puzzle_pool {
    uuid id PK
    text game_id
  }

  daily_index {
    uuid id PK
    uuid pool_id FK
  }
```

## Scripts (from repo root)

- `npm run db:generate` — Drizzle kit generate
- `npm run db:migrate` / `db:migrate:staging` / `db:migrate:prod` — migrate + apply RLS
- `npm run db:force-rls` — re-run migrate (re-applies policies)
- `npm run db:rls:check` / `test:rls` — FORCE catalog + isolation proofs
- `npm run db:prepare` — migrate + seed
- `npm run db:seed` — demo leaderboard players (`@seed.encore.local`) — **local only**
- `npm run db:clear:test` — remove seed/demo users (+ cascaded LB) and stub `daily_index`
- `npm run db:clear:all -- yes` — truncate all app tables (schema kept); blocked on production
- `npm run db:reset` — clear:all + migrate; `db:reset:seed` also reseeds
- `npm run db:copy:prod-to-staging -- preview` — show prod/staging hosts + approx row counts
- `npm run db:copy:prod-to-staging -- yes` — wipe staging and restore a full production dump (`pg_dump` / `pg_restore`; re-applies RLS)

```bash
# Preview what seed clear would remove
npm run db:clear:test -- preview

# Wipe local DB rows and start empty
npm run db:clear:all -- yes
# or
npm run db:reset

# Wipe + put demo leaderboard data back
npm run db:reset:seed

# Clone production → staging for real-data deploy tests (staging only)
npm run db:copy:prod-to-staging -- preview
npm run db:copy:prod-to-staging -- yes
```

Staging: `ENCORE_ENV=staging npm run db:clear:test -- yes` (never `clear:all` / `reset` on production). After a prod→staging copy, keep staging Access-gated (real PII + password hashes).

Summit staff authoring uses `summit_pool_drafts` (0020): immutable saved pool sources and an idempotent review queue. Staff APIs use the owner pool and audit mutations. No grants are given to `encore_app`; ENABLE and FORCE RLS apply. Playable battle content remains in versioned build snapshots, not in this table. See [battle authoring](../../docs/summit/battle-improvements.md).

Feedback uses `contact_submissions` (migration `0021_feedback`) with allowlisted JSON diagnostics and bug/feature kinds. All fields retain staff-only owner access and forced RLS. See ADR 0025.
