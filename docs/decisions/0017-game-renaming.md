# 17. Game renaming (Stitch / Quilt / Weave)

Date: 2026-07-24

## Status

Accepted

## Context

Encore’s three player games shipped under working names Zip, Patches, and Wend. Those names are fine for mechanics discussions but carry unnecessary brand-collision risk for a public product. The genres themselves are public-domain grid logic (path fill, rectangle tiling, word paths); we need ownable product names and stable `gameId`s without third-party branding.

Historical ADRs [0006](0006-zip-solution-model.md), [0013](0013-patches-solution-model.md), and [0014](0014-wend-solution-model.md) keep their filenames and bodies; this ADR is the source of truth for current public names.

## Decision

| Old     | New    | `gameId` | Route     | Package               |
| ------- | ------ | -------- | --------- | --------------------- |
| Zip     | Stitch | `stitch` | `/stitch` | `@encore/game-stitch` |
| Patches | Quilt  | `quilt`  | `/quilt`  | `@encore/game-quilt`  |
| Wend    | Weave  | `weave`  | `/weave`  | `@encore/game-weave`  |

**Seed continuity: Option A** - `dailySeed(gameId, …)` / `practiceSeed(gameId, …)` incorporate the new `gameId`. Past on-the-fly dailies and practice tokens re-derive to different boards. No legacy `seedKey`. Golden snapshots and catalogue JSON are regenerated under the new ids.

**URLs:** Time-boxed SPA redirects `/zip/*`→`/stitch/*`, `/patches/*`→`/quilt/*`, `/wend/*`→`/weave/*` for ~30 days, then remove. No permanent aliases.

**Database:** Migration updates `game_id` (and catalogue version/token prefixes) on plays, streaks, pools, daily index, and leaderboard tables.

## Consequences

- Archives, streaks, and leaderboard rows migrate with `game_id`; puzzle content for a given calendar date changes wherever seeds are derived on the fly.
- Curated catalogue tokens keep their suffix shape but prefixes become `stitch-cat-v2-*`, `quilt-cat-v1-*`, `weave-cat-v1-*`; encodings must match `practiceSeed(newGameId, token)`.
- Shared play chrome uses neutral `.encore-shell*` classes (not game-branded zip shell).
- Docs, npm scripts, and e2e routes follow the new names; justified non-game hits (`*.zip`, `release:patch`, gzip) remain.
