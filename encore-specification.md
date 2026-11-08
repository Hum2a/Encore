# Encore — Product & Technical Specification

> **Name:** `Encore` — locked. **Status:** v0.3 (scaffold-aligned). **Owner:** Humza.
> Adapted to the Project Scaffold & Spec Template v0.4. Per-game specs (Stitch first) implement the contracts here.

**Stack (per your standard template):** TypeScript · React + Vite · Hono on Cloudflare Workers · Cloudflare Pages · Neon Postgres + **Drizzle** · **Better Auth** · **npm workspaces + Turborepo** · `concurrently` dev runner · Vitest + Playwright · Changesets · TypeDoc.

> **Reconciliation note:** earlier drafts used pnpm; this version uses **npm workspaces** to match your default. Script naming follows **`<domain>:<action>`** throughout (bare names only for top-level aggregates: `dev`, `build`, `check`, `ship-it`, `doctor`, `setup`).

---

## 1. Project meta (§1)

| Field | Value |
|---|---|
| **Name** | Encore |
| **One-liner** | Infinite practice + replay-any-day for a family of daily grid logic puzzles. |
| **Type** | Personal product (portfolio-grade). |
| **Audience** | Players (mobile-heavy); reviewers = potential employers/collaborators viewing the repo. |
| **Primary goal** | Depth/polish — a maximalist, professional repo that also ships a genuinely good product. |
| **Deadline** | None hard; phased. |

---

## 2. Product overview

Encore offers **infinite practice** and **replay of any past day** for grid logic puzzles — filling the gap left by suites that lock one puzzle per game per day. All puzzles are **self-generated and self-branded**; we own the genres (path-fill, rectangle-tiling, word-path), not anyone else's names, art, or puzzles.

Launch games (build order): **Stitch** (path), **Quilt** (tiling), **Weave** (word-path) — all the same core problem, *cover the grid exactly once under constraints*, so they share one engine (~70% reuse). This is **mobile-heavy**: touch-first, 60 fps board interaction (§9).

### 2.1 The core insight
A puzzle is a **pure function of a seed**: `generate(hash(version:gameId:date:difficulty))`. So **daily** = today's seed, **practice** = random seed (infinite), **replay any day** = that date's seed — **no puzzle storage needed**, it re-derives identically forever. Exception: **Weave** is generated offline into a **pre-validated pool** indexed by date (§7.4).

### 2.2 Branding & IP (non-negotiable)
Own genres, own names, own puzzles. No third-party names/logos/colours/puzzles. Mechanics (Hamiltonian-path, exact-cover tiling, word-path) are public-domain genres. `Stitch`/`Quilt`/`Weave` = working genre names; finals confirmed per-game.

---

## 3. Goals, non-goals, success criteria

**Goals** — guaranteed-unique, infinite, well-formed puzzles; frictionless replay of any day; excellent touch-first responsive UX; no-login play with an account system wired for future; a shared engine so game #N is cheap; a fresh clone → running in **one command**.

**Non-goals (v1)** — realtime multiplayer; hardened competitive leaderboards (§13.5); native mobile apps (PWA only); payments/email/media surfaces (§9.4).

**Success criteria** — 100% of boards pass the uniqueness invariant in CI; practice gen < 50 ms off-thread; daily board byte-identical across devices/rebuilds; **60 fps during drag** on mid-range mobile, tap targets ≥ 44 px; new game = one interface + one renderer, no engine changes; **fresh clone → `npm run setup` → `npm run dev`** works from the README alone.

---

## 4. Game suite

| Game | Genre | On-the-fly? | Content dep | Solver core |
|------|-------|-------------|-------------|-------------|
| **Stitch** | Hamiltonian path through ordered waypoints | Yes | None | Path DFS + waypoint order |
| **Quilt** | Partition into squares / tall / wide rects w/ size clues | Yes | None | Exact-cover / CSP |
| **Weave** | Trace N words covering every open tile once, around walls | No — pool | Dictionary | Path DFS + dictionary exact-cover |

---

## 5. Product features

**Modes:** Daily (one canonical board per game/date/difficulty) · Practice (endless random) · Archive (date picker to replay any day).

**Around the board:** timer, streak, personal stats (best time, solves, win rate); solver-driven **hints** (next *forced* move, never random); undo/reset; refresh-safe **resume**; Easy/Medium/Hard by solve-branching (§7.5); **share** (emoji/grid + seed-encoded link); **touch-first interactions** (§9).

**What's New:** in-app changelog surface powered by **Herald** (your package), fed by the release pipeline (§9.4 build-process / release:board).

**Accessibility (first-class):** colourblind-safe palettes + non-colour cues (patterns/labels) — essential for Quilt regions & Weave colours; full keyboard play; ARIA; reduced-motion.

---

## 6. Determinism model

**Hard invariant:** `generate(seed, version)` is **pure** — same `(seed, version)` ⇒ byte-identical board anywhere, forever. Seeded PRNG only; **no** `Math.random`/`Date.now`/locale/unstable iteration in any generation path (lint-enforced). Seeds: `dailySeed(gameId, isoDate, difficulty)`, `practiceSeed(gameId, token)`.

**Generator versioning:** each game pins `generatorVersion`; a shipped version's output is never mutated; new versions affect future dates only; golden snapshots guard drift (§11).

---

## 7. Architecture, engine & structure (§3, §4)

### 7.1 Shape
```
apps/web (Pages, React+Vite, PWA) ──REST──► apps/api (Hono, Workers) ──► Neon (Drizzle, RLS)
        │  Web Worker: generation                     ▲ cron
        └── imports packages/engine-core + game-*      │
tooling/pool-generator (offline → Neon, Weave) ─────────┘
```

### 7.2 Monorepo layout (npm workspaces + TS project references)
```
encore/
├─ package.json (workspaces)  turbo.json  tsconfig.json (refs)  tsconfig.base.json  .nvmrc
├─ .changeset/                                  # Changesets
├─ AGENTS.md                                    # SINGLE SOURCE for agent rules → rules:sync
├─ .cursor/rules/*.mdc  CLAUDE.md  .windsurfrules  .aider.conf.yml  .github/copilot-instructions.md   # GENERATED
├─ .gitignore  .cursorignore  .cursorindexingignore  .aiderignore   # SYNCED from base → ignore:sync
├─ .env.example  .dev.vars.example              # committed; real files never
├─ .github/workflows/  (ci.yml, deploy.yml, release.yml, pool-generate.yml)
├─ scripts/                                     # setup, doctor, keys, env-merge, rules-sync, ignore-sync, version-sync, release-board
├─ docs/  (decisions/NNNN-*.md ADRs, index.md, generated api/)
├─ packages/
│  ├─ shared/        # cross-cutting types + zod contracts (single source of truth; drives test:contracts)
│  ├─ engine-core/   # grid, RNG, GameModule, uniqueness harness, difficulty grader, test kit
│  ├─ game-zip/  game-patches/  game-wend/      # implement GameModule
│  └─ ui-kit/        # responsive board, pointer/touch input, design tokens
├─ apps/  web/  api/
└─ tooling/  pool-generator/
```

**Conventions (§4):** feature/domain folders (not type folders); shared types live only in `packages/shared`; framework-agnostic cores separate from adapters; `index.ts` barrels for public surface, deep imports discouraged; path aliases `@/...` (no `../../..`); kebab-case files, PascalCase components; tests co-located; each package owns `src/`, `package.json`, README; TS project references so `typecheck` = `tsc -b --pretty` is incremental.

### 7.3 Where generation runs
Stitch/Quilt: client, in a **Web Worker** (UI free for 60 fps); deterministic, so daily+practice both client-side. Weave: **offline** pool (§7.4), fetched by date/random.

### 7.4 The game engine contract (engine-core)
```ts
export interface GameModule<Puzzle, Solution, Move, PlayState> {
  readonly id: string; readonly displayName: string;
  readonly generatorVersion: number; readonly difficulties: Difficulty[];
  generate(opts: GenerateOptions): Generated<Puzzle, Solution>;   // pure, deterministic
  solve(puzzle: Puzzle, cap?: number): Solution[];                // up to `cap` solutions
  isUnique(puzzle: Puzzle): boolean;                              // solve(p,2).length === 1
  gradeDifficulty(puzzle: Puzzle): DifficultyScore;
  init(puzzle: Puzzle): PlayState;
  applyMove(state: PlayState, move: Move): MoveResult<PlayState>;
  isSolved(state: PlayState): boolean;
  hint(state: PlayState): Hint | null;                           // next FORCED deduction
  encode(puzzle: Puzzle): string; decode(s: string): Puzzle;     // URL-safe
}
```
A **game registry** (`register/getGame/listGames`) keeps app/api game-agnostic. Input/rendering is a UI concern (§9); the engine only defines the abstract `Move`.

**Uniqueness harness** (shared, the codebase's most important invariant): `buildFullSolution → deriveClues → loop{ solve(cap=2); if 1 ship; if >1 addConstraint; if 0 reseed }`. Enforced in CI.

**Weave pool:** `pool-generator` picks words → lays self-avoiding paths as an exact cover → places walls → `solve` against the broad validity dictionary (cap=2) → keep only unique → score → quality-filter → write to `puzzle_pool`; a cron keeps a buffer; `daily_index` pins each date.

**Difficulty grading (§7.5):** solver emits a trace (forced-technique count, backtrack depth, branching) → `DifficultyScore` → Easy/Medium/Hard by per-game thresholds. Not clue count.

---

## 8. Database (§5)

**Drizzle** schema is source of truth; `db:generate` → versioned migrations; `db:migrate` applies. Env-scoped via a `with-env` wrapper: `db:migrate:staging`, `db:migrate:prod`, `db:seed:staging`.

**Schema v1:** `sessions`, `users` (Better Auth), `plays`, `streaks`, `puzzle_pool`, `daily_index` (`user_id` nullable everywhere for the auth seam). Indexes on obvious paths (`plays(session_id, game_id)`, `daily_index(game_id, date, difficulty)`, `puzzle_pool(game_id, difficulty)`).

**RLS (non-negotiable — data is session/user-scoped):**
- Every table ships with RLS **forced**. `db:force-rls` enables + forces RLS on all tables (none ships without it).
- Policies scope rows to the caller: the API sets a per-request identity (`SET LOCAL app.current_session = ...` / `app.current_user`) and policies use `USING (session_id = current_setting('app.current_session', true)::uuid OR user_id = current_setting('app.current_user', true)::uuid)`. `puzzle_pool`/`daily_index` are read-only reference data (policy: authenticated read).
- `db:rls:check` proves cross-tenant reads/writes are blocked; runs in CI (`test:rls`).
- `db:prepare` orchestrates `migrate → force-rls → seed` (used by `setup`).
- Local dev: `db:seed`, `db:reset`, `db:studio`.

---

## 9. Cross-platform, responsive & touch design

> Mobile-heavy; **touch is the primary input**, desktop a first-class enhancement. One component tree; responsive CSS + a shared input hook.

**Layout/breakpoints:** mobile < 640 / tablet 640–1024 / desktop > 1024. Mobile = single column, board fills width, primary controls in a **thumb-reachable bottom bar**, stats collapsible. Desktop = multi-pane with a side panel, hover/tooltips, keyboard shortcuts. Board = square sized to `min(vw, available height)`, cells square, **tap targets ≥ 44 px**; `env(safe-area-inset-*)`; portrait primary, landscape reflows.

**Single input abstraction:** a `usePointerInput` hook using **Pointer Events only** (`pointerdown/move/up/cancel` + capture) — one codepath for mouse/touch/pen. Exposes `onCellPress/onDragEnterCell/onCellRelease/onLongPress` + live path. Games never touch raw events.

**Touch rules:** drag-to-trace with back-track-to-undo (Stitch/Weave) + tap-to-extend fallback; tap/cycle + long-press alt-action (Quilt); `touch-action:none` (no scroll/zoom mid-drag); no double-tap-zoom / 300 ms delay; `user-select:none`, `-webkit-touch-callout:none`; nearest-cell snap tolerance; multi-touch suppressed during a trace; haptics (`navigator.vibrate`, gated by setting + reduced-motion).

**60 fps rendering:** path/region overlay on a dedicated SVG/canvas layer via `requestAnimationFrame` + coalesced pointer events — **not** React re-render per move; memoised geometry, recompute on resize only; code-split per game; reserve board space (no CLS).

**Desktop affordances:** full keyboard play (cursor + shortcuts ⌘Z/Hint/Reset), hover, right-click = long-press. **PWA:** manifest + service worker shell; on-the-fly games playable offline.

---

## 10. Security, auth & licensing (§6)

**Auth (§12 detail):** anonymous **signed-cookie sessions** built in v1 (all stats/streaks key to `session_id`); **Better Auth** fully wired but feature-flagged (`ENABLE_ACCOUNTS`), with a **claim/merge** flow linking an anon session to a new account. Delivers "an auth system ready for future expansion" without blocking frictionless play.

**Keys:** `keys:generate` / `keys:show` create signing/encryption keys as part of setup (session cookie secret, etc.) — never hand-written, never committed.

**Boundaries:** zod validation on every route; authZ on every protected route; CORS locked to the web origin; rate-limit `POST /v1/plays`; secrets via Wrangler secrets / dashboard only; cron/internal endpoints behind a secret.

**Licensing:** private v1 recommended. If any part is published (e.g. open-sourcing `engine-core` for portfolio credibility) → AGPL + **canary watermarking** (`banner`/`postinstall` hook). Decision in §16.

---

## 11. Testing (§11) — thorough

Vitest (unit/integration) + Playwright (e2e/a11y/visual). Named scripts:
- `test:unit` (+ `test:unit:watch`) — core logic, incl. **the uniqueness property test** (large seed sample per game/difficulty → exactly one solution) and **determinism** (same seed ⇒ identical `encode`).
- `test:integration` — API/DB against a disposable Neon branch (or pglite).
- `test:rls` — RLS blocks cross-tenant access (non-negotiable).
- `test:contracts` — web/api contracts (from `packages/shared`) stay in sync.
- `test:e2e` — Playwright at **mobile + desktop viewports, emulated touch**: play daily → streak increments; archive replay loads identical board; refresh resumes; drag-trace AND tap-to-extend both solve; bottom-bar reachable on small screens.
- `test:a11y` — axe-core (`@a11y`).
- `test:visual` — visual regression (`@visual`).
- `coverage` — with a threshold. Golden snapshots guard generator drift.
- `test:ci` — the full suite for CI (typecheck + coverage + rls + a11y + e2e + visual).

---

## 12. Tooling, DX & automation (§7, §8)

**Quality:** TS strict; `typecheck` (`tsc -b`); `lint`/`lint:fix`/`format`/`format:check`; `size` (bundle budget, enforced — matters most for `engine-core`/`ui-kit`/web); `check` = `typecheck && lint && format:check && test:unit && size` (all-green-locally); `ship-it` = `check` + ship banner (pre-push gate); `clean` / `reset`; pre-commit hook (lint + typecheck).

**One-command setup — `npm run setup`** (idempotent, prints a summary + next step): check prerequisites (`.nvmrc`/`engines`) → install → **merge env templates** (§below) → `keys:generate` if missing → `db:prepare` → `rules:sync` + `ignore:sync` → `doctor` → print "You're ready → next: `npm run dev`". Plus `doctor` (env/node/tooling/DB reachable), `reset` (clean + reinstall), `db:reset` (drop + reseed) kept distinct. **Dev runner:** `dev` via `concurrently` (named, coloured web/api).

**Env templates:** commit `.env.example` + `.dev.vars.example` (grouped/commented by concern); `setup:env:merge` / `setup:dev-vars:merge` append **only missing** keys (never overwrite), reporting what they added; `setup:dev-vars:sync` keeps `.dev.vars` aligned as it grows.

**Instruction-file sync — `rules:sync`:** single source `AGENTS.md` → generates `.cursor/rules/*.mdc`, `CLAUDE.md`, `.windsurfrules`, `.aider.conf.yml`, `.github/copilot-instructions.md`, each with a "do not edit — generated from AGENTS.md" banner. `rules:check` (drift) in `setup` + CI.

**Ignore-file sync — `ignore:sync`:** a shared base list derives `.gitignore` (node_modules, build output `dist/.output/.wrangler/.turbo`, real env files but not `*.example`, coverage/reports/logs/caches/OS junk/editor dirs), `.cursorignore` (hard-exclude secrets/env, build output, large binaries/media from Cursor entirely), `.cursorindexingignore` (index-exclude but readable: lockfile, generated types, fixtures, large data), and `.aiderignore`. `ignore:check` drift in CI.

---

## 13. Non-functional

**13.1 Perf** — gen < 50 ms off-thread; 60 fps drag on mid mobile; lazy game bundles; edge-cache Weave pool. **13.2 A11y** — WCAG-minded, ≥ 44 px, keyboard-complete, colourblind-safe + non-colour cues. **13.3 Privacy (UK/GDPR)** — anonymous by default, no PII without account, functional-only cookies, export/delete. **13.4 Security** — see §10. **13.5 Anti-cheat** — deterministic boards ⇒ **leaderboards out of scope v1**; personal stats don't need it. **13.6 i18n** — Stitch/Quilt language-neutral; Weave English v1, swappable dictionary.

---

## 14. API surface (Hono)
```
POST /v1/session · GET /v1/puzzle/:game/:date · GET /v1/puzzle/:game/practice
GET /v1/archive/:game · POST /v1/plays · GET /v1/stats/:game · GET /v1/share/:playId
POST /v1/auth/* (Better Auth + claim/merge, when enabled) · POST /internal/pool/replenish · GET /v1/healthz
```
Cross-cutting: zod validation, per-request RLS identity, rate limiting, CORS, structured logging.

---

## 15. CI/CD, deployment & releases (§9)

**CI (`ci.yml`, PRs):** `check` on every PR; `test:ci` (full suite incl. rls/a11y/e2e/visual + coverage); **drift checks** fail if `rules:check` / `ignore:check` / `version:sync` would change anything; **Conventional Commits** enforced; Pages **preview** deploy.

**Deploy (`deploy.yml`):** env-scoped, migrate-then-deploy — `db:migrate:<env>` → deploy API (`wrangler --env <env>`) → `deploy:web:<env>`. `deploy:preview` for throwaways; `deploy:staging`; `deploy:prod` **guarded** (protected branch / release tag). Secrets via `wrangler secret put`. Prints live URL + version.

**Releases (`release.yml`, Changesets):** `changeset` (author intent + bump) per PR → `version` (`changeset version`, bumps every workspace + writes `CHANGELOG.md`) → `release` (`build && changeset publish`, tags `vX.Y.Z`). `version:sync` propagates the version to in-source `VERSION`, docs badges, `wrangler.toml` (CI drift-checked). GitHub Release from the changelog; `release:patch` for quick single-package patches; aborts on dirty tree / failed `check` / already-tagged. Tag push → prod deploy + board update.

**What's New — `release:board`:** reads the new version's changelog → **Claude API** rewrites commits into user-facing notes grouped Added/Changed/Fixed → produces a **draft** Herald board entry → **review gate** (I edit/approve) → publishes + links from the GitHub Release; falls back to a plain changelog entry if the API is unavailable. Never auto-posts raw commits.

---

## 16. Documentation (§10)

Lean README (what/why/quickstart `setup`→`dev` + links); single `docs/` tree; **ADRs** in `docs/decisions/NNNN-title.md` (one per meaningful decision — seed with: record-ADRs, deterministic-seed model, own-generated-vs-mirror, npm-workspaces, RLS-scoping); a docs index/map; per-package READMEs. Rules: docs change in the same PR (part of DoD); prefer generated (`docs:api` via **TypeDoc**, changelog from commits); delete untrustworthy docs; comments explain *why*.

---

## 17. Definition of Done (§12)
`check` passes · fresh clone → `setup` → `dev` works from README alone · `deploy:staging` clean · generated files (rules/ignores/version) in sync, drift checks green · version consistent everywhere, release flow clean · docs updated with the change · no secrets/watermark leaks · uniqueness invariant green · polished for audience.

---

## 18. Stack defaults deliberately N/A for v1 (called out, not silently dropped)
- **Payments (Stripe/LemonSqueezy)** — no paid surface v1. Wire if a Pro tier appears.
- **Email (Resend)** — none until accounts send verification/notifications (arrives with Better Auth if enabled).
- **Media/CDN (Bunny)** — no user media; static assets via Pages/edge.
- **Realtime (DO/PartyKit)** — no multiplayer/live surface v1.
These stay in the template's toolbox; adding any is additive, not a rearchitecture.

---

## 19. Roadmap (phases)

| Phase | Deliverable |
|-------|-------------|
| **P0** | Workspaces + tooling + quality foundation (npm/Turbo/TS refs, lint/format, `check`/`ship-it`/`doctor`/`clean`/`reset`/`size`, hello-world web+api deploy) |
| **P1** | DX & governance & release plumbing (`setup`, env-merge, `keys:*`, `AGENTS.md`+`rules:sync`/`rules:check`, `ignore:sync`, Changesets + `version:sync` + `release:board`, docs/ADRs/TypeDoc, full CI `test:ci` + drift + Conventional Commits, `deploy:staging/prod/preview`) |
| **P2** | `engine-core` (contract, RNG, uniqueness harness, difficulty grader, test kit) + `packages/shared` |
| **P3** | `ui-kit` + app shells (responsive layout + touch/pointer input, PWA, session bootstrap) |
| **P4** | Persistence + Auth + **RLS** (Drizzle schema v1, migrations, anon sessions, Better Auth flagged, `db:force-rls`/`db:rls:check`, `test:rls`, plays/stats/streak endpoints) |
| **P5** | **Stitch** (own spec) · **P6** Quilt · **P7** Weave + pool pipeline |
| **P8** | Polish: stats/streak/share, a11y + device pass, Herald What's-New surface, enable accounts, optional leaderboards |

`encore-build-prompts.md` implements P0–P4; Stitch's own spec implements P5.

---

## 20. Open decisions (§14)
1. **Styling** — **defaulted to Tailwind (app chrome/layout) + CSS custom-property design tokens (colourblind-safe)**; board overlay drawn in SVG/canvas regardless. Override if you'd prefer CSS Modules/vanilla.
2. **Per-game final names** — confirmed in each game's spec.
3. **License** — private v1; decide whether to open `engine-core` (then AGPL + canary).
4. **Weave dictionaries** — **closed:** SCOWL-derived answer vs validity lists vendored in `@encore/game-weave` (ADR 0007).
5. **Accounts at launch** — Better Auth enabled or flagged-off for v1.
6. **Leaderboards** — confirm out-of-scope v1.
