# @encore/db

Drizzle schema v1, migrations, RLS SQL, and streak helpers.

## Tables

`sessions`, `users`, `plays`, `streaks`, `puzzle_pool`, `daily_index`, `auth_tokens`

## Scripts (root)

- `npm run db:generate` — drizzle-kit generate
- `npm run db:migrate` — apply migrations
- `npm run db:force-rls` — enable + force RLS policies
- `npm run db:rls:check` — verify cross-tenant isolation
- `npm run db:prepare` — migrate → force-rls → seed
