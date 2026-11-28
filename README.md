<p align="center">
  <a href="https://encore.casa"><strong>encore.casa</strong></a>
</p>

<h1 align="center">Encore</h1>

<p align="center">
  Infinite practice + replay-any-day for daily puzzles
  (<strong>Stitch</strong>, <strong>Quilt</strong>, <strong>Weave</strong>, <strong>Glyph</strong>, <strong>Kinship</strong>, <strong>Grove</strong>).
</p>

<p align="center">
  <img alt="version" src="https://img.shields.io/badge/version-0.1.0-blue">
  <img alt="node" src="https://img.shields.io/badge/node-%3E%3D22-339933">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-lightgrey">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a>
  &nbsp;·&nbsp;
  <a href="docs/index.md">Docs</a>
  &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contributing</a>
  &nbsp;·&nbsp;
  <a href="SECURITY.md">Security</a>
</p>

## Quick start

```bash
npm run setup
npm run dev
```

|     |                                  |
| --- | -------------------------------- |
| Web | http://localhost:5173            |
| API | http://localhost:8787/v1/healthz |

> [!NOTE]
> `setup` is idempotent: installs deps, merges env templates, generates signing keys, syncs agent rules, and runs doctor.

## Games

**Stack** is the software ecosystem guessing game at `/stack`: languages, frameworks,
libraries, runtimes, compilers and developer tools in a frozen, searchable tree.
Includes daily, archive, practice and one catalogue puzzle per technology. Regenerate
with `npm run stack:catalogue`. See [the design and release contract](docs/decisions/0027-stack-technology-tree.md).
No additional environment variables or database migrations are required.

**Kinship** is a public animal taxonomy guessing game at `/kinship`, with daily, archive and practice play. Its 149-species catalogue uses a frozen, attributed GBIF classification snapshot. See the [complete build scope](docs/kinship-build-plan.md) and [game documentation](packages/game-kinship/README.md). No additional environment variables or database migrations are required.

**Grove** is the plant taxonomy game at `/grove`: one mystery plant, 20 guesses, and the deepest shared rank on each guess. Answers come from a curated 151-species pool. Any accepted Plantae species in the pinned GBIF snapshot is a legal guess. See [ADR 0026](docs/decisions/0026-grove-plant-taxonomy.md) and [the build plan](docs/grove-build-plan.md). No additional environment variables or database migrations are required.

**Summit** is the beta Pokémon battle family, with daily trainer challenges, archives, practice, drafts and gauntlets. Its reusable [battle engine](packages/battle-engine/README.md) uses exact engine pins, replay checks and development timing via `npm run summit:engine:bench`. The [content layer](packages/game-summit/README.md) freezes versioned pools, trainers and challenges with `npm run summit:content`.

The battle catalogue at `/summit/battles` filters challenges by trainer, generation and type. Battles include visible stat stages, collapsible supporting panels and local music playback that continues between battles. `/admin/summit` includes a pool draft checker and export tool; publishing still goes through the offline content release process.

|               |                                                                                   |
| ------------- | --------------------------------------------------------------------------------- |
| Improvements  | [Battle improvements and generation coverage](docs/summit/battle-improvements.md) |
| Specification | [Summit spec](encore-summit-spec.md)                                              |
| Build plan    | [Summit build plan](docs/summit-build-plan.md)                                    |

## Scripts

| Script          | Description                                         |
| --------------- | --------------------------------------------------- |
| `setup`         | One-command bootstrap (env, keys, rules, doctor)    |
| `dev`           | Start web + API (concurrently)                      |
| `build`         | Build all workspaces                                |
| `check`         | typecheck + lint + format + unit tests + size       |
| `ship-it`       | `check` + ready-to-push banner                      |
| `doctor`        | Verify Node version and tooling                     |
| `housekeep`     | Report build, cache, and test junk (no deletes)     |
| `clean`         | Delete that junk (`housekeep:all`)                  |
| `test:e2e`      | Playwright (mobile + desktop)                       |
| `changeset`     | Author a changeset for release                      |
| `version`       | Bump versions + sync VERSION constants              |
| `release:patch` | Scaffold a patch changeset for all fixed packages   |
| `release:cut`   | Local: version + sync + commit (`--push` optional)  |
| `release`       | Tag/publish when tree is clean                      |
| `release:board` | Draft What's New notes (`--approve` publishes JSON) |

> [!TIP]
> `housekeep:builds`, `housekeep:caches`, and `housekeep:tests` delete one group. `housekeep:all` and `clean` delete all three. `reset` still removes `node_modules` and reinstalls.

Turborepo's local build cache is limited to 1 GB and seven days in `turbo.json`.
Web build snapshots include the versioned species libraries, so an unlimited cache
can otherwise accumulate gigabytes of duplicate static assets. Published library
shards in `apps/web/public/catalogues/` are required runtime data, not disposable caches.

See `package.json` for the full `<domain>:<action>` script surface.

### Release flows

1. **CI:** PR with a changeset → merge → Changesets Version PR → merge → create tag `vX.Y.Z` (or `npm run release`) → tag workflows draft board / prod deploy.
2. **Local cut:** `npm run release:cut -- --minor` → push → tag → deploy. See [CONTRIBUTING.md](CONTRIBUTING.md).

What's New: `/whats-new` reads `apps/web/public/whats-new.json` (updated on `release:board --approve`).

## Structure

```
encore/
├── apps/web           React + Vite (SPA assets on the Worker)
├── apps/api           Hono + Static Assets (unified Cloudflare Worker)
├── packages/
│   ├── shared         Shared types / VERSION
│   ├── engine-core    GameModule contract, RNG, uniqueness
│   ├── ui-kit         Board shell, pointer input
│   ├── db             Drizzle schema + migrations
│   ├── analytics      First-party analytics helpers
│   ├── battle-engine  Pinned battle simulation (Summit)
│   ├── game-stitch    Stitch path-fill
│   ├── game-quilt     Quilt rectangle tiling
│   ├── game-weave     Weave word-path
│   ├── game-lattice   Lattice digit grid
│   ├── game-polar     Polar two-value grid
│   ├── game-crest     Crest placement grid
│   ├── game-rung      Rung word ladder
│   ├── game-needle    Needle category guess
│   ├── game-meld      Meld number merge
│   ├── game-glyph     Glyph letter-mark (classic / Duo / Trio)
│   ├── game-kinship   Kinship taxonomy guess
│   ├── game-atlas     Atlas geography
│   └── game-summit    Summit pools, trainers, challenges
└── tooling/pool-generator   Weave pool generation
```

## Deploy

Staging / production are a **single Worker** each (`encore-staging` / `encore-production`) on `staging.encore.casa` and `encore.casa`: SPA + `/v1` API, no Pages.

Pushes to `master` (or `main`) deploy to staging automatically after CI is green (`.github/workflows/deploy.yml`). Production still deploys from a `v*` tag. Manual runs: Actions → Deploy.

```bash
npm run deploy:staging
npm run deploy:prod
npm run secrets:sync:staging   # push .dev.vars.staging → Worker
npm run secrets:check:prod     # verify required secrets before prod sync
```

|             |                                                        |
| ----------- | ------------------------------------------------------ |
| Environment | [ENV.md](ENV.md): per-env files, secrets, DNS, go-live |
| Ops         | [Launch checklist](docs/launch-checklist.md)           |

## Docs

|             |                                                                                      |
| ----------- | ------------------------------------------------------------------------------------ |
| Index       | [Documentation index](docs/index.md)                                                 |
| Environment | [ENV.md](ENV.md)                                                                     |
| Agents      | [AGENTS.md](AGENTS.md)                                                               |
| People      | [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [LICENSE](LICENSE) |
| Decisions   | [ADRs](docs/decisions/)                                                              |

## Launch status

**Public games:** Stitch, Quilt, Weave (daily / practice / catalogue / archive / soft leaderboards). Accounts (Better Auth) on staging/production when `ENABLE_ACCOUNTS=true`. Platform through auth hardening, RLS, admin, and analytics is in place. First public cut targets **0.1.0**.

Summit World Tour adds a 33-Pokémon rotation spanning all nine introduction generations and exhibitions against Iris, Diantha, Professor Kukui, Leon and Nemona. Browse trainer regions, battle rules and challenge types at `/summit/battles`. Staff can save shared pool drafts and submit sources for review at `/admin/summit`. Publication retains the offline content validation and balance gates. See [battle improvements](docs/summit/battle-improvements.md).

Feedback: home and game header Feedback buttons submit bug reports and feature requests to `/admin/contact`. Apply migration `0021_feedback` before deploying. See [ADR 0025](docs/decisions/0025-feedback-tickets.md).

Grid-game navigation, keyboard controls, timer policy and progress compatibility are documented in [the grid experience quality pass](docs/quality/grid-experience.md).

### Parlance - language family tree

Parlance joins Kinship, Grove and Stack in Trees at `/parlance`. Find a world language in 20 guesses, with documented family branches, native-name and ISO-code search, hints, daily and archive play, practice and a 238-target catalogue. The frozen Glottolog 5.2 adaptation distinguishes genealogical relationships from the World languages navigation root. See [content and classification notes](packages/game-parlance/README.md). Rebuild its catalogue with `npm run parlance:catalogue`.
