# @encore/db

Drizzle schema v1, migrations, RLS SQL, and streak helpers.

## Tables

`sessions`, `users`, `plays`, `streaks`, `puzzle_pool`, `daily_index`, `auth_tokens`

## Scripts (root)

- `npm run db:generate` — drizzle-kit generate
- `npm run db:migrate` — apply migrations + RLS
- `npm run db:force-rls` — re-apply RLS policies
- `npm run db:rls:check` — PGlite cross-tenant isolation tests
- `npm run db:prepare` — migrate + seed (used by `setup`)
