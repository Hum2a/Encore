# `@encore/db`

Drizzle schema, migrations, and RLS policies for Encore (Neon Postgres).

## Tables

`sessions` (play), `users` (`role`), `plays`, `streaks`, `puzzle_pool`, `daily_index`, Better Auth `auth_*`, staff `admin_audit` / `email_events`, first-party `analytics_*` (visitors, devices, events, play_paths, rollups, bot_rejects, alert_state).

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
