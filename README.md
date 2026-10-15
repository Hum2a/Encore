# Encore

![version](https://img.shields.io/badge/version-0.1.0-blue)

Infinite practice + replay-any-day for daily puzzles (**Stitch**, **Quilt**, **Weave**, **Glyph**, **Kinship**).

**Kinship** is a public animal taxonomy guessing game at `/kinship`, with daily, archive and practice play. Its 149-species catalogue uses a frozen, attributed GBIF classification snapshot. See the [complete build scope](docs/kinship-build-plan.md) and [game documentation](packages/game-kinship/README.md). No additional environment variables or database migrations are required.

## Quick start

Summit is the beta Pokémon battle family, with daily trainer challenges, archives, practice, drafts and gauntlets. Its reusable [battle engine](packages/battle-engine/README.md) uses exact engine pins, replay checks and development timing via `npm run summit:engine:bench`. The [content layer](packages/game-summit/README.md) freezes versioned pools, trainers and challenges with `npm run summit:content`.

The battle catalogue at `/summit/battles` filters challenges by trainer, generation and type. Battles include visible stat stages, collapsible supporting panels and local music playback that continues between battles. `/admin/summit` includes a pool draft checker and export tool; publishing still goes through the offline content release process. See [battle improvements and generation coverage](docs/summit/battle-improvements.md), the [specification](encore-summit-spec.md) and the [build plan](docs/summit-build-plan.md).

```bash
npm run setup
npm run dev
```

`setup` is idempotent: installs deps, merges env templates, generates signing keys, syncs agent rules, and runs doctor.

- Web: http://localhost:5173
- API: http://localhost:8787/v1/healthz

## Scripts

| Script          | Description                                         |
| --------------- | --------------------------------------------------- |
| `setup`         | One-command bootstrap (env, keys, rules, doctor)    |
| `dev`           | Start web + API (concurrently)                      |
| `build`         | Build all workspaces                                |
| `check`         | typecheck + lint + format + unit tests + size       |
| `ship-it`       | `check` + ready-to-push banner                      |
| `doctor`        | Verify Node version and tooling                     |
| `test:e2e`      | Playwright (mobile + desktop)                       |
| `changeset`     | Author a changeset for release                      |
| `version`       | Bump versions + sync VERSION constants              |
| `release:patch` | Scaffold a patch changeset for all fixed packages   |
| `release:cut`   | Local: version + sync + commit (`--push` optional)  |
| `release`       | Tag/publish when tree is clean                      |
| `release:board` | Draft What’s New notes (`--approve` publishes JSON) |

See `package.json` for the full `<domain>:<action>` script surface.

### Release flows

1. **CI:** PR with a changeset → merge → Changesets Version PR → merge → create tag `vX.Y.Z` (or `npm run release`) → tag workflows draft board / prod deploy.
2. **Local cut:** `npm run release:cut -- --minor` → push → tag → deploy. See [CONTRIBUTING.md](CONTRIBUTING.md).

What’s New: `/whats-new` reads `apps/web/public/whats-new.json` (updated on `release:board --approve`).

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
│   ├── game-stitch    Stitch path-fill
│   ├── game-quilt     Quilt rectangle tiling
│   ├── game-weave     Weave word-path
│   ├── game-lattice   Lattice digit grid
│   ├── game-polar     Polar two-value grid
│   ├── game-crest     Crest placement grid
│   ├── game-rung      Rung word ladder
│   ├── game-needle    Needle category guess
│   └── game-glyph     Glyph letter-mark (classic / Duo / Trio)
└── tooling/pool-generator   Weave pool generation
```

## Deploy

Staging / production are a **single Worker** each (`encore-staging` / `encore-production`) on `staging.encore.casa` and `encore.casa` — SPA + `/v1` API, no Pages.

Pushes to `master` (or `main`) deploy to staging automatically after CI is green (`.github/workflows/deploy.yml`). Production still deploys from a `v*` tag. Manual runs: Actions → Deploy.

```bash
npm run deploy:staging
npm run deploy:prod
npm run secrets:sync:staging   # push .dev.vars.staging → Worker
npm run secrets:check:prod     # verify required secrets before prod sync
```

See [ENV.md](ENV.md) for per-env files, secrets (`secrets:sync` / `secrets:list` / `secrets:check`), DNS, and the production go-live checklist. Ops checklist: [docs/launch-checklist.md](docs/launch-checklist.md).

## Docs

- [Documentation index](docs/index.md)
- [ENV.md](ENV.md)
- [AGENTS.md](AGENTS.md)
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [LICENSE](LICENSE)
- [ADRs](docs/decisions/)

## Launch status

**Public games:** Stitch, Quilt, Weave (daily / practice / catalogue / archive / soft leaderboards). Accounts (Better Auth) on staging/production when `ENABLE_ACCOUNTS=true`. Platform through auth hardening, RLS, admin, and analytics is in place. First public cut targets **0.1.0**.

Summit World Tour adds a 33-Pokémon rotation spanning all nine introduction generations and exhibitions against Iris, Diantha, Professor Kukui, Leon and Nemona. Browse trainer regions, battle rules and challenge types at `/summit/battles`. Staff can save shared pool drafts and submit sources for review at `/admin/summit`. Publication retains the offline content validation and balance gates. See [battle improvements](docs/summit/battle-improvements.md).
