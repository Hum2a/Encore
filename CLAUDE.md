<!-- do not edit — generated from AGENTS.md -->

# Encore - Agent Instructions

> Single source of truth for AI coding agents. Run `npm run rules:sync` after edits.

## Project

**Encore** - infinite practice + replay-any-day for daily grid logic puzzles (Stitch, Quilt, Weave). TypeScript monorepo: React+Vite web, Hono Workers API, Neon+Drizzle, npm workspaces + Turborepo.

## Hard invariants (never violate)

### Determinism

- `generate(seed, version)` is **pure**: same `(seed, version)` ⇒ byte-identical board everywhere, forever.
- **Only** seeded PRNG (`makeRng` in `engine-core`) - **no** `Math.random`, `Date.now`, locale, or unstable iteration in generation paths (lint-enforced in `engine-core` and `game-*`).
- Seeds: `dailySeed(gameId, isoDate, difficulty)`, `practiceSeed(gameId, token)`.
- Generator versions are pinned; never mutate shipped output.

### Uniqueness

- Every published puzzle has exactly one solution: `solve(puzzle, cap=2).length === 1`.
- The `makeUnique` harness in `engine-core` enforces this in CI.
- If a game needs an `engine-core` change, the contract was incomplete - fix the contract, not the game.

### Game-agnostic core

- Games implement `GameModule<Puzzle, Solution, Move, PlayState>` - no game logic in `apps/web` or `apps/api`.
- App and API use the game registry (`register` / `getGame` / `listGames`).
- New game = one module + one renderer; no engine changes.

### One input codepath

- All pointer/mouse/touch/pen input goes through `usePointerInput` (Pointer Events only).
- Games never touch raw DOM events.
- Board overlay renders via `requestAnimationFrame` - not React re-render per move.

### Battle family (Summit)

- **Runtime simulation only in the lazy battle worker:** pinned `@pkmn/sim` is never imported by the Summit `GameModule`, registries, web shell or generate worker. Full-engine Node content validation and offline balance tooling are separate from runtime play.
- The `GameModule` is a **pure reducer over worker-produced `TurnRecord`s** (`action`, `logHash`, `snapshot`, `outcome`); it never simulates a turn.
- **Journals are append-only.** Official attempts cannot restart, reroll or undo. Restored journals must be re-simulated and hash-checked by the worker; `replay_rejected` / `version_mismatch` void the attempt with a notice, no result and no streak change. A voided official attempt cannot be replayed.
- **Published content versions are frozen:** pool, trainer and challenge changes append new versions with a UTC schedule cut-over; retain old snapshots for archive dates.
- **No `Math.random` / `Date.now` in `packages/battle-engine` runtime code.** Use `makeRng` forks for team, battle and AI seeds; strip simulator `|t:|` timestamp lines before hashing. Node `build/` and `scripts/` tooling are excluded from the runtime lint scope.
- **Fair day replaces solution uniqueness for Summit only:** identical date, challenge and pinned versions produce the same six, battle RNG and AI RNG; static pure balance checks reject unsuitable teams. `solve` / `isUnique` are trivial on valid puzzles, as with Kinship; simulated balance checks run offline.
- **Input exception:** Summit uses native buttons and keyboard controls (arrows, Enter, `S`, Esc), following the Glyph/Kinship input precedent. These dispatch the same actions; this exception does not change grid-game `usePointerInput` rules.
- **UTC day boundary; difficulty tiers share the six.** `medium` only at launch; v2 adds `easy` and `hard`, which reuse the medium daily's six and seeds (only the trainer's AI and, on hard, its levels change) and keep separate dailies, streaks and boards. Engine upgrades ship at 00:00 UTC, bump `generatorVersion`, re-pin fixtures, void old-engine in-progress official battles with a notice, and retain completed result records.
- **Optional server verification:** the simulator never enters the default API Worker bundle; re-simulation loads a separately built engine module only when `SUMMIT_SERVER_VERIFY` is on, and mismatches go to moderation (never auto-hidden).
- **Separate engine budget (D9):** lazy `battle-engine-*` chunk has a 2.6 MB raw / 600 KB gzip limit, outside the planned 2,200 KB main bundle budget. See [ADR 0024](docs/decisions/0024-pokemon-battle-family.md).

### Auth (accounts)

- Accounts only when `ENABLE_ACCOUNTS=true`. Identity is **Better Auth** (`/api/auth/*`); play identity remains the anon `encore_session` cookie + `sessions` table.
- Password sign-in requires a **verified** email (`requireEmailVerification`).
- Magic link, verification, and password-reset tokens are single-use and short-lived (BA defaults / plugin TTL).
- Never log secrets or full magic/reset/verify URLs outside `ENVIRONMENT=development`.
- Resend from-addresses in staging/prod must be `@encore.casa` (`magic@` / `verify@` / `reset@` / `traffic@`; fallback `hello@`). No `onboarding@resend.dev` outside local development.
- Guest progress is claimable **once** per anon session after auth (`POST /v1/auth/claim`); already-claimed sessions → **409**.
- Google OAuth is optional when `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are set. Optional MFA: TOTP + passkeys (Better Auth plugins).
- Abuse controls: Turnstile on auth forms, login lockout (10/10m), HIBP password checks, generic public errors.
- Account settings at `/account` (`/v1/account/*`): profile, password, email change, sessions/revoke-all, export, soft-delete.
- Soft-delete + grace (`ACCOUNT_DELETE_GRACE_DAYS`); hard purge unlinks plays/streaks (`user_id = null`), cancels Stripe Premium when billing on, and wipes identity/BA/email_events/analytics. Staff DSAR: `/v1/admin/users/:id/gdpr`.
- **Progress sync (signed-in):** catalogue clears and in-progress boards sync to Neon (`user_catalogue_*` / `user_play_states`) on login, app boot, and tab focus via merge sync (`POST /v1/account/progress/sync`). Account settings can reset **catalogue** only. Guests stay IndexedDB-local. See ADR `0019-account-progress-sync`.
- **Premium (optional `ENABLE_BILLING`):** Stripe Checkout + 7-day trial + Customer Portal; entitlement from `subscriptions` via webhooks. Phase 1 gate: catalogue Generate more / endless. See ADR `0016-encore-premium`.
- BA sessions ~24h with `updateAge` rotation + web keepalive (`/v1/auth/me` forwards `Set-Cookie`); sign-out rotates `encore_session`. Canonical host apex `encore.casa` (www → apex); staging crons off.
- Auth UI and transactional emails use Encore branding only (no third-party puzzle IP).

### Roles (RBAC)

- Exactly three application roles on `users.role`: **`user`** (default), **`admin`**, **`developer`**.
- **Admin panel** (`/v1/admin/*`, `/admin` UI): `admin` and `developer` only - use `canAccessAdminPanel` / `requireStaff`. Ordinary `user` is always denied.
- **Privilege order:** `user` < `admin` < `developer`. Bootstrap/env elevation never downgrades.
- **Clients never set roles.** Better Auth `role` field is `input: false`; signup hooks force `user`.
- **DB enforces role changes:** trigger `users_guard_role` requires `set_config('app.allow_role_change', 'on', true)` in-transaction. Staff role APIs exist under `/v1/admin/*` (audit-logged); no public self-serve role API.
- **Elevation paths:** (1) `DEVELOPER_EMAILS` / `ADMIN_EMAILS` allowlists on session resolve; (2) ops promote scripts `auth:promote:admin[:staging|:prod]` / `auth:promote:developer[:staging|:prod]` (or `auth:grant-role` with `ENCORE_ENV`); (3) staff admin role mutations.
- Never put role allowlists in the client bundle. Treat role grants like secrets/ops.

### Beta testers (early access)

- **Not a fourth role.** Binary membership on `users.is_beta_tester` (default false). Staff (`admin` / `developer`) do **not** get beta access unless explicitly granted.
- **Named flags** in `@encore/shared` (`BETA_FLAGS`); `/v1/auth/me` returns `isBetaTester` + `betaFlags` (active registry ids for members only). Gate with `hasBetaFlag` / catalog `status: 'beta'`.
- **DB enforces membership changes:** trigger `users_guard_beta` requires `set_config('app.allow_beta_change', 'on', true)`.
- **Grant paths:** (1) `BETA_TESTER_EMAILS` allowlist (upgrade-only on `/v1/auth/me`); (2) ops `auth:grant-beta[:staging|:prod]` / `auth:revoke-beta[:staging|:prod]`; (3) staff admin `PATCH /v1/admin/users/:id/beta` (audit `user.beta.set`). See ADR `0018-beta-tester-early-access`.

### RLS (database)

- **Every** public table must have `ENABLE` + **`FORCE` ROW LEVEL SECURITY** and policies in [`packages/db/sql/rls/policies.sql`](packages/db/sql/rls/policies.sql) in the **same change** as the migration. Schema PRs without RLS are incomplete.
- Dual path: play APIs use `withRls` → `SET LOCAL ROLE encore_app` + `app.current_session` / `app.current_user`. Identity (Better Auth / role ops) uses the **owner pool** - never `encore_app` for `auth_*`.
- **Admin panel** (`/v1/admin/*`, `/admin` UI): staff-only; cross-tenant reads via `withAdminDb` (owner pool). Never return password hashes or raw auth tokens. Mutations must write `admin_audit`.
- Auth secrets (`auth_session`, `auth_account`, `auth_verification`, passwords, tokens): **no GRANT to `encore_app`** + restrictive deny policies. Never query them from the play path.
- Play/tenant writes (`plays` / `streaks`): `WITH CHECK` requires `session_id = app.current_session`.
- `npm run test:rls` must stay green (PGlite proves FORCE catalog, cross-tenant deny, auth deny).
- Schema map (do not re-index blindly): [`.cursor/rules/encore-db.mdc`](.cursor/rules/encore-db.mdc) and [`packages/db/README.md`](packages/db/README.md).

### Analytics (first-party)

- Product analytics is **first-party only** (`@encore/analytics` + `POST /v1/analytics/ingest` + Neon). No third-party trackers.
- Every visit creates/touches a visitor (`encore_vid`); events micro-batch from the web shell. Puzzle path capture is observe-only - do not add a second input codepath.
- Never return `ip_raw` from admin APIs (hash only). Never log passwords. Staff events are tagged `is_staff`.
- Admin UI: `/admin/product`. Alerts/digests via `ANALYTICS_ALERT_EMAIL` + Resend. See ADR `0010-first-party-analytics`.

## Conventions

- **Package manager:** npm workspaces. Scripts: `<domain>:<action>` (bare only for aggregates: `dev`, `build`, `check`, `ship-it`, `doctor`, `setup`).
- **Structure:** feature/domain folders; shared types only in `packages/shared`; framework-agnostic cores separate from adapters.
- **Imports:** path aliases `@encore/...`; barrels via `index.ts`; no deep `../../..` imports.
- **Naming:** kebab-case files, PascalCase components; tests co-located.
- **DB:** Drizzle is source of truth; RLS forced on every table - see **RLS (database)** invariants + schema map.
- **Auth:** Better Auth (password + magic + verify + reset + optional Google/TOTP/passkeys via Resend) + anon play sessions + claim-once; roles `user`/`admin`/`developer`; flagged `ENABLE_ACCOUNTS`.
- **Secrets:** never committed, never in client bundle, never in Cursor context.
- **Docs:** update README/ENV/ADR in the same change as meaningful decisions.
- **Definition of done:** `npm run check && npm run test:ci && npm run build` green; drift checks (`rules:check`, `ignore:check`, `version:sync --check`) pass.

## UI & design (web + ui-kit)

Encore's visual language is light, editorial grid-puzzle UI - not a generic dashboard.

- **No long dashes:** never use em dash (U+2014), en dash (U+2013), or similar Unicode dashes in product copy, UI strings, emails, meta tags, or comments that ship with the site. Use a normal hyphen-minus (`-`) or rephrase. Enforced by ESLint + `lint:dashes`.
- **Tokens first:** colours, fonts, radius, focus via CSS vars in `packages/ui-kit/src/tokens/tokens.css` (`--encore-*`). Fonts: Fraunces (display) + Source Sans 3 (UI).
- **Do not style shared UI with Tailwind utility classes inside `packages/ui-kit`.** Vite/Tailwind often does not scan that package, so layouts collapse (full-width unstyled modals, broken grids). Use semantic classes in `tokens.css` (e.g. `.encore-sheet*`, `.encore-focus-ring`) or real CSS in `apps/web/src/app.css`.
- **Tailwind is OK in `apps/web` only** when the class string lives in files Vite already scans. Prefer matching existing surfaces (`.home-*`, `.encore-shell*`, `.encore-sheet*`) over inventing a new look.
- **Composition:** one job per section; brand/display type for titles; muted lede; pill buttons (`border-radius: 999px`) for primary game actions; 44px min touch targets; `encore-focus-ring` on interactive controls.
- **Sheets/modals:** use `.encore-sheet-backdrop` + `.encore-sheet` (centered card, elevated surface, 2×2 stat tiles, pill actions). Bottom-sheet on small screens, centered on `sm+`.
- **Motion:** short, purposeful (sheet enter, solve pulse); always respect `prefers-reduced-motion`.
- **Avoid:** purple-on-white AI defaults, cream+terracotta clichés, emoji-heavy chrome, multi-layer neon glows, card-in-card nesting, dashboard stat strips in heroes.

## IP & branding

Own genres, own names, own puzzles. No third-party puzzle names, logos, colours, or content.

**Summit-only product-owner exception (2026-10-13):** official Pokémon names, art and data are allowed for the Summit battle family on encore.casa. Summit keeps its own game name, curated pools, seeds, wording and presentation; do not copy another battle product's code, copy text, pool data or styling. Include a "not affiliated" notice in Summit About/Terms and retain engine and sprite credits. All other games retain ADR 0003's existing rules. See the [ADR 0003 addendum](docs/decisions/0003-own-generated-vs-mirror.md#addendum-2026-10-13).

**Home category labels exception (2026-10-14):** the product owner approved the familiar names LinkedIn, Wordle and Metazooa (plus Pokémon) as the home page's category tab labels only. They are plain text labels: no logos, colours, fonts or other branding, and game names, puzzles and copy stay our own. See the [second ADR 0003 addendum](docs/decisions/0003-own-generated-vs-mirror.md#addendum-2026-10-14).

## Phases

- **P0-P4:** platform (this repo's build prompts) - no game logic until game specs.
- **P5+:** Stitch, Quilt, Weave each implement `GameModule` per their spec.

## When editing

1. Match surrounding code style and abstractions.
2. Minimize scope - focused diffs only.
3. New logic needs Vitest tests; schema changes need migrations + `policies.sql` RLS + `test:rls` green.
4. Run `rules:sync` and `ignore:sync` after changing this file or ignore base.
5. Never commit `.env`, `.dev.vars`, or generated keys.

## Coordination (GitHub Issues)

GitHub Issues are the shared task list for every agent working on this repo. Humza can adjust the lanes below at any time.

### Agents and lanes

| Label               | Agent          | Lane                                                                                         |
| ------------------- | -------------- | -------------------------------------------------------------------------------------------- |
| `agent:grok`        | Grok (Mudkip)  | Infrastructure, deploys, CI, Cloudflare, Neon, auth and email, plus orchestration and triage |
| `agent:muse`        | Muse (Turtwig) | App and game features, gameplay and UI                                                       |
| `agent:dot`         | Dot (Codex)    | Self-contained features and bug fixes with clear acceptance criteria, and tests              |
| `agent:claude`      | Claude         | Larger refactors, code review of other agents' PRs, and docs                                 |
| `agent:antigravity` | Antigravity    | Bgr8Dev work, and in-editor work Humza drives himself                                        |

### Grok Bots

Work in the Grok lane also names the specific Grok Bot that owns it, with a `grokbot:<name>` label next to `agent:grok`:

- `grokbot:mudkip`: infrastructure, deploys and orchestration in every repo.
- `grokbot:masterb8er`: the B8 Marketing repo in Bgr8Dev only (app work and repo-specific fixes).
- `grokbot:bgr8m8`: other Bgr8 work that isn't the B8 Marketing repo.

In this repo only `grokbot:mudkip` applies.

### Rules

1. **Work only from GitHub issues.** No issue, no work: ask for one to be opened.
2. **Every issue is assigned to exactly one agent** via one `agent:*` label. The issue body must be a detailed brief: context, the exact files or areas involved, acceptance criteria, and constraints. If the brief is thin, ask on the issue before starting.
3. **Claim before starting.** Check the issue isn't already `status:claimed`. Then add `status:claimed` (replacing `status:ready`) and comment "Claimed by <agent>".
4. **Stay in your lane.** If you need work from another lane, open a new issue labelled for that agent instead of doing it yourself.
5. **One issue per PR.** The PR body says "Closes #N". Set `status:in-review` when the PR is open.
6. **PRs only.** Never merge, deploy, publish to npm, force-push, or rebase the default branch unless Humza says so.
7. **Never commit secrets.** Secrets live in GitHub or Cloudflare secret stores only.
8. **When stuck**, add `status:blocked` and/or `needs-humza` and say exactly what decision or access is needed.
9. **Grok (`grokbot:mudkip`) is the orchestrator for now.** It triages new issues, assigns the `agent:*` label, and keeps `status:*` labels honest.
10. **UI work** uses the `@hum2a/playground` design system where the repo has app UI.

### Labels

`agent:grok`, `agent:muse`, `agent:dot`, `agent:claude`, `agent:antigravity` (owner, exactly one); `grokbot:mudkip` (which Grok Bot, on Grok-lane issues); `status:ready`, `status:claimed`, `status:in-review`, `status:blocked` (state); `needs-humza` (needs his approval or input). New issues: use the "Agent task" template.

### This repo

- No production deploys unless Humza says so.
- After editing this file, run `npm run rules:sync` (CI runs it too).
