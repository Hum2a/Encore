# Encore — Build Prompt Kit (Foundation, P0–P4)

> Companion to `encore-specification.md`, aligned to Project Scaffold Template v0.4. Copy-paste into Cursor, run **in order**; verify each phase's **Acceptance criteria** before moving on. Every phase leaves the repo in a working, deployable state.
> Games (Stitch → Quilt → Weave) are **separate prompt sets** after P4 that implement the `GameModule` contract. Do **not** build a game in these phases.
> **Package manager:** npm workspaces. **Scripts:** `<domain>:<action>` (bare only for top-level aggregates: `dev/build/check/ship-it/doctor/setup`).

---

## Global deliverables — EVERY phase must satisfy these

A phase is **not done** unless it ships all that apply:

1. **Scripts** — every capability runnable via a documented `<domain>:<action>` script, wired through Turborepo; `dev` uses `concurrently` (named, coloured). Keep the full surface working (stub not-yet-applicable ones to exit 0 with a message): `setup, dev, build, check, ship-it, doctor, clean, reset, typecheck, size, coverage, lint, lint:fix, format, format:check, test, test:unit(:watch), test:integration, test:rls, test:contracts, test:e2e, test:a11y, test:visual, test:ci, db:generate, db:migrate(:staging|:prod), db:force-rls, db:rls:check, db:prepare, db:seed(:staging), db:reset, db:studio, keys:generate, keys:show, setup:env:merge, setup:dev-vars:merge, setup:dev-vars:sync, rules:sync, rules:check, ignore:sync, ignore:check, deploy:preview, deploy:staging, deploy:prod, deploy:web:staging, deploy:web:prod, changeset, version, version:sync, release, release:patch, release:board, docs:api, pool:generate, pool:validate`.
2. **Tests** — new logic has Vitest unit/property tests; generation changes ship the **uniqueness property test**; schema changes ship a migration + `test:rls`; user-visible behaviour gets Playwright E2E at **mobile + desktop viewports (emulated touch)**.
3. **Deploy** — Wrangler (api) + Pages (web) config valid; CI/deploy workflows green.
4. **Generated + synced files** — `AGENTS.md` is the single source; `rules:sync` regenerates the per-agent files (banner: "do not edit — generated from AGENTS.md"); `ignore:sync` regenerates ignore files from the base list. `rules:check`/`ignore:check`/`version:sync` drift-checks pass.
5. **DB** — schema changes ship reversible Drizzle migrations; **RLS forced on every table**; exercised in CI against a disposable DB.
6. **Auth** — anon sessions enforced on protected routes (from P4); Better Auth wiring kept working (flagged).
7. **Docs** — README/package READMEs, `ENV.md`, and an **ADR** for any meaningful decision, updated in the same change.
8. **Secrets** — never committed, never in client bundle, never in Cursor context (`.cursorignore`); keys via `keys:generate` / Wrangler secrets.

Whole-task DoD = `npm run check && npm run test:ci && npm run build` green, drift checks green, deploy valid, docs + ADRs updated.

---

## Phase 0 — Workspaces, tooling & quality foundation

**Prompt:**

```
Scaffold an npm-workspaces monorepo "encore" per spec §7.2, plus the quality tooling. Create:

- Root package.json with workspaces (packages/*, apps/*, tooling/*), engines + .nvmrc, and the FULL
  script surface from Global deliverables #1 (stub the not-yet-applicable ones to exit 0 with a note).
- turbo.json task graph; `dev` runs web+api via concurrently (named, coloured).
- tsconfig.base.json (strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes) + root tsconfig.json
  using TS PROJECT REFERENCES; `typecheck` = tsc -b --pretty. Path aliases @/… configured.
- ESLint + Prettier shared config; .editorconfig. Lint rule banning Math.random/Date.now in
  packages/engine-core and packages/game-*.
- Aggregates: check = typecheck && lint && format:check && test:unit && size ; ship-it = check + banner ;
  size (bundle budget) ; clean (dist/.turbo/coverage/reports) ; reset (clean + reinstall) ; doctor
  (node version, tooling, later env/DB) ; pre-commit hook (lint + typecheck).
- Vitest workspace config; Playwright config with "mobile" (Pixel-class, touch) + "desktop" projects; empty passing suites.
- Package stubs: packages/shared, packages/engine-core, packages/ui-kit, tooling/pool-generator; each with src/, package.json, README, index.ts barrel.
- apps/web: minimal React+Vite app rendering "Encore", pinging api /v1/healthz; Cloudflare Pages config.
- apps/api: minimal Hono Worker, GET /v1/healthz → {ok:true}; wrangler.toml with env placeholders (staging/prod).
- Basic ignore files by hand for now (gitignore/cursorignore/cursorindexingignore) — P1 replaces them with ignore:sync.
- README + ENV.md skeleton. ADR docs/decisions/0001-record-architecture-decisions.md + 0004-npm-workspaces.md.

Do NOT implement game logic, UI input, DB, or release automation yet.
```

**Acceptance criteria**

- `npm install && npm run check && npm run build && npm run test:e2e` pass locally.
- web pings api /v1/healthz in dev; `typecheck` is incremental (tsc -b). No Math.random/Date.now lint violations.
- `ship-it`, `doctor`, `clean`, `reset` exist and behave; ADRs present.

---

## Phase 1 — DX, governance & release plumbing

**Prompt:**

```
Add the developer-experience, governance, and release automation per spec §12, §15, §16. All scripts
IDEMPOTENT and printing a clear summary.

Setup & env:
- `setup` (one command): check prerequisites (.nvmrc) → install → setup:env:merge + setup:dev-vars:merge →
  keys:generate (if missing) → db:prepare (stub until P4) → rules:sync + ignore:sync → doctor →
  print "You're ready → next: npm run dev".
- Commit .env.example and .dev.vars.example (grouped/commented by concern: auth, db, third-party).
- setup:env:merge / setup:dev-vars:merge APPEND ONLY MISSING keys (never overwrite), report additions;
  setup:dev-vars:sync keeps .dev.vars aligned with the example.
- keys:generate / keys:show: generate signing/encryption keys (session cookie secret etc.); never committed.

Agent rules (single source):
- AGENTS.md is the single source of truth (mirror the spec's invariants: determinism, uniqueness, game-agnostic, one-input-codepath, conventions).
- rules:sync generates .cursor/rules/*.mdc, CLAUDE.md, .windsurfrules, .aider.conf.yml,
  .github/copilot-instructions.md — each with a "do not edit — generated from AGENTS.md" banner.
- rules:check fails on drift (in setup + CI).

Ignore sync:
- A shared base list → ignore:sync generates .gitignore, .cursorignore, .cursorindexingignore, .aiderignore.
  .cursorignore hard-excludes secrets/env + build output + large media from Cursor; .cursorindexingignore
  index-excludes but keeps readable (lockfile, generated types, fixtures, large data). ignore:check drift in CI.

Releases (Changesets):
- Init Changesets. changeset (author) ; version (changeset version: bump every workspace + CHANGELOG.md) ;
  release (build && changeset publish, tag vX.Y.Z) ; release:patch. version:sync propagates version to an
  in-source VERSION constant, docs badges, wrangler.toml (CI drift-checked). Abort on dirty tree / failed check / tagged version.
- release:board: read the new version's changelog → call the Claude API to rewrite commits into user-facing
  notes grouped Added/Changed/Fixed → emit a DRAFT Herald board entry → REVIEW GATE (await approval) →
  publish + link from the GitHub Release; fall back to a plain changelog entry if the API is unavailable.

Docs:
- Lean README; docs/ tree with index.md; ADR template + seed ADRs (0002-deterministic-seed-model,
  0003-own-generated-vs-mirror, 0005-rls-scoping). docs:api via TypeDoc.

CI/CD:
- ci.yml: on PR run `check`; run `test:ci` (typecheck + coverage + test:rls + test:a11y + test:e2e + test:visual);
  drift checks (rules:check, ignore:check, version:sync); enforce Conventional Commits; Pages preview deploy.
- deploy.yml: env-scoped migrate-then-deploy: db:migrate:<env> → wrangler --env <env> → deploy:web:<env>.
  deploy:preview (throwaway); deploy:staging; deploy:prod guarded (protected branch / release tag). Prints URL + version.
- release.yml: Changesets release; tag push triggers prod deploy + release:board.
```

**Acceptance criteria**

- Fresh clone → `npm run setup` → `npm run dev` works following the README only.
- Editing AGENTS.md then `rules:sync` regenerates all agent files; `rules:check` fails if stale. Same for `ignore:sync`/`ignore:check`.
- `setup:env:merge` adds only missing keys and never clobbers existing values (tested).
- A dummy changeset → `version` bumps workspaces + writes CHANGELOG; `version:sync` updates VERSION/wrangler.toml; drift-checked in CI.
- `release:board` produces a draft entry and blocks on approval; falls back cleanly with no API.
- CI runs `test:ci` + drift checks + Conventional Commits; deploy.yml migrates before deploying and is env-scoped.

---

## Phase 2 — `packages/shared` + `engine-core`

**Prompt:**

```
Implement packages/shared and packages/engine-core per spec §6–§7.

packages/shared:
- Cross-cutting types + zod schemas for API contracts (session, play, stats, share DTOs). Single source of
  truth imported by web + api; drives test:contracts. No engine logic here.

packages/engine-core (framework-free, zero runtime deps):
- Seeded PRNG (mulberry32/xoshiro from cyrb53 hash); makeRng(seed) → {next,int,pick,shuffle} — the ONLY randomness.
- Seed helpers dailySeed/practiceSeed. Immutable Grid model (cells, walls, adjacency, (de)serialize).
- GameModule<Puzzle,Solution,Move,PlayState> exactly as spec §7.4 + supporting types.
- Game registry (register/getGame/listGames).
- Uniqueness harness makeUnique(strategy, budget) — spec loop; returns solve(p,2).length===1 or throws.
- Difficulty grading scaffold gradeFromSolveTrace(trace) → DifficultyScore.
- Test kit: assertUnique(module, seeds[]), assertDeterministic(module, seed), goldenSnapshot helpers.
- Unit + property tests using an in-test stub game. Full TSDoc; wire docs:api (TypeDoc) to cover it.

(Global deliverables apply — scripts, tests, docs/ADR, drift.)
```

**Acceptance criteria**

- RNG deterministic (same seed ⇒ same sequence). `makeUnique` only returns unique boards (tested via stub).
- engine-core has no React/Hono/DB deps; lint confirms no Math.random/Date.now. `docs:api` generates reference for shared + engine-core.

---

## Phase 3 — `ui-kit` + app shells (responsive + touch-first)

**Prompt:**

```
Build packages/ui-kit and wire apps/web into a game-agnostic, touch-first responsive shell per spec §9.
Styling: Tailwind for chrome/layout + CSS custom-property design tokens (colourblind-safe); board overlay in SVG/canvas.

ui-kit input:
- usePointerInput hook using POINTER EVENTS ONLY (one codepath for mouse/touch/pen) + setPointerCapture.
  Semantic callbacks onCellPress/onDragEnterCell/onCellRelease/onLongPress + live traced path. Implement
  drag-to-trace with back-track-undo, tap-to-extend, nearest-cell snap tolerance, multi-touch suppression, capture past edges.

ui-kit board & layout:
- GridBoard: pluggable cell renderer + a SEPARATE overlay layer (SVG/canvas) updated via requestAnimationFrame
  with coalesced pointer events (NOT React re-render per move; target 60 fps).
- Responsive: board square = min(vw, available height); cells square; >=44px targets; touch-action:none,
  user-select:none, -webkit-touch-callout:none on the board; env(safe-area-inset-*).
- Layout: mobile single-column + thumb-reachable BottomBar; desktop multi-pane + SidePanel. Components:
  Timer, StreakBadge, StatPanel, HintButton, Undo/Reset, DifficultyPicker, ShareSheet — keyboard-accessible, ARIA, focus rings.
- Design tokens (colourblind-safe + non-colour cues); prefers-reduced-motion; optional haptics helper (gated).
- WebWorkerClient: runs GameModule.generate off-thread.

apps/web:
- Routes /:game (daily), /:game/practice, /:game/archive, /:game/d/:date. GameHost lazy-loads the module,
  generates (Worker) or fetches (pooled), renders responsively. Session bootstrap POST /v1/session.
  In-progress state to IndexedDB (resume on refresh). PWA manifest + service-worker shell. Registered stub games only.

apps/api: POST /v1/session (signed httpOnly anon cookie); stub stats/archive.

Tests: unit (gesture logic); E2E mobile+desktop (emulated touch): drag-trace solves a stub; tap-to-extend
solves; bottom-bar reachable small-viewport; refresh resumes; test:a11y (axe) passes; test:visual baseline.
```

**Acceptance criteria**

- /:game renders the responsive shell with a stub board generated in a Web Worker; session requested.
- Drag traces + back-track undoes; same board solvable by tap-to-extend; mobile E2E passes with touch; no scroll/zoom on drag; bottom bar thumb-reachable.
- Keyboard-only play works; `test:a11y` green; refresh restores from IndexedDB.

---

## Phase 4 — Persistence, Auth & RLS

**Prompt:**

```
Add Neon + Drizzle persistence, the auth system, and RLS per spec §8, §10, §14.

Schema & migrations (Drizzle = source of truth):
- db:generate → versioned migrations; db:migrate(:staging|:prod) via a with-env wrapper.
- Schema v1: sessions, users, plays, streaks, puzzle_pool, daily_index (user_id nullable). Indexes per spec §8.
- Neon serverless HTTP driver in apps/api. Disposable Neon branch (or pglite) in CI.

RLS (non-negotiable):
- db:force-rls enables + FORCES RLS on every table. Policies scope rows to a per-request identity set by the
  API (SET LOCAL app.current_session / app.current_user); puzzle_pool/daily_index = read-only reference.
- db:rls:check proves cross-tenant reads/writes are blocked; test:rls covers it; db:prepare = migrate → force-rls → seed.

Anon auth (built + enforced):
- Hono session middleware: verify signed cookie, upsert sessions, set the RLS identity GUC, attach to ctx.
  All play/stats routes require a valid session.

Better Auth (wired, flagged ENABLE_ACCOUNTS):
- users table, /v1/auth/* routes, web client, email/passwordless. Ship functional but OFF by default.
- POST /v1/auth/claim links the current anon session to the signed-in user and migrates plays/streaks (tested).

Endpoints: POST /v1/plays (start/complete/fail; transactional streak update), GET /v1/stats/:game,
GET /v1/archive/:game, GET /v1/share/:playId. zod on every handler; rate-limit /v1/plays.

Tests: streak math (increment on consecutive days; reset on gap), play recording, stats aggregation,
session issue/verify, claim/merge, and test:rls (cross-tenant blocked). E2E: complete a daily → streak
increments; with ENABLE_ACCOUNTS on, sign up + claim migrates stats. test:contracts green (shared DTOs).
```

**Acceptance criteria**

- Migrations run + reverse clean on a fresh Neon branch (CI). RLS forced on all tables; `db:rls:check`/`test:rls` prove cross-tenant is blocked.
- Anonymous play works with no account; protected routes reject missing/invalid sessions.
- Consecutive-day completion increments the streak; a gap resets it. With ENABLE_ACCOUNTS=true, sign-up + claim migrates the anon session's stats.
- All handlers reject malformed input (400); `test:contracts` passes.

---

## After P4 — next deliverables (separate docs)

- **`encore-zip-spec.md`** (Phase 5): Stitch's `Puzzle/Solution/Move/PlayState`, Hamiltonian-path generator +
  waypoint placement, path solver, the `GenerationStrategy` for the uniqueness harness, hint deductions,
  difficulty bands, the drag-trace React renderer, and unit/property/e2e tests. Implements the contract — **no engine changes**.
- Then **Quilt** (exact-cover) and **Weave** (dictionary + `pool:generate`/`pool:validate` pipeline, cron) specs.

**Rule of thumb:** if a game needs an `engine-core` change, the contract was incomplete — fix the contract, not the game.
