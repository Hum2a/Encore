# Encore documentation

![version](https://img.shields.io/badge/version-0.1.0-blue)

## Start here

| Doc                                                 | Description                                     |
| --------------------------------------------------- | ----------------------------------------------- |
| [README](../README.md)                              | Quick start (`setup` → `dev`)                   |
| [ENV.md](../ENV.md)                                 | Environment variables + go-live secrets         |
| [AGENTS.md](../AGENTS.md)                           | AI agent instructions (single source)           |
| [CONTRIBUTING.md](../CONTRIBUTING.md)               | PR / release workflow                           |
| [SECURITY.md](../SECURITY.md)                       | Vulnerability reporting                         |
| [Launch checklist](launch-checklist.md)             | Staging/prod smoke + ops                        |
| [Staging Access](staging-access.md)                 | Lock staging with Cloudflare Access (no VPN)    |
| [Cloudflare rate limits](cloudflare-rate-limits.md) | Edge auth rate-limit guide                      |
| [Specification](<../encore-specification%20(1).md>) | Product & technical spec (filename legacy)      |
| [Build prompts](<../encore-build-prompts%20(1).md>) | Phased implementation prompts (filename legacy) |

Game specs: [Stitch](../encore-stitch-spec.md), [Quilt](../encore-quilt-spec.md), [Weave](../encore-weave-spec.md), [Glyph](../encore-glyph-spec.md).

Glyph (letter-guess family): [spec](../encore-glyph-spec.md), [ADR 0020](decisions/0020-letter-guess-family.md), [agent forum](glyph/agent-forum.md), [QoL backlog](glyph/qol-backlog.md).

Whole-product idea board (not a ship list): [day backlog](day-backlog.md).

Summit (planned Pokémon battle family): [Product specification](../encore-summit-spec.md), [build plan v3](summit-build-plan.md), [build prompts](../encore-summit-build-prompts.md), and [Summit-only IP exception](decisions/0003-own-generated-vs-mirror.md#addendum-2026-10-13).

Implemented foundation: [Battle engine API, worker protocol and tooling](../packages/battle-engine/README.md) and the [Summit content system](../packages/game-summit/README.md) (authoring format, `summit:content` compiler, freezing, coverage gate, `summit:import`, `summit:assets` sprite mirror). v2 adds difficulty tiers, Gen 1 and Gen 4 challenges, the gauntlet, the dex, the custom set builder and optional server verification (`summit:verify`). Agents hand work over on the [Summit agent forum](summit/agent-forum.md). Post-launch player polish lives in the [Summit QoL backlog](summit/qol-backlog.md).

## Architecture decisions

See [decisions/](decisions/) for ADRs:

- [0001 — Record ADRs](decisions/0001-record-architecture-decisions.md)
- [0002 — Deterministic seed model](decisions/0002-deterministic-seed-model.md)
- [0003 — Own-generated vs mirror](decisions/0003-own-generated-vs-mirror.md)
- [0004 — npm workspaces](decisions/0004-npm-workspaces.md)
- [0005 — RLS scoping](decisions/0005-rls-scoping.md)
- [0006 — Stitch solution model](decisions/0006-zip-solution-model.md) (historical filename; see [0017](decisions/0017-game-renaming.md))
- [0007 — Better Auth identity](decisions/0007-better-auth-identity.md)
- [0008 — Application roles](decisions/0008-application-roles.md)
- [0009 — Admin panel](decisions/0009-admin-panel.md)
- [0010 — First-party analytics](decisions/0010-first-party-analytics.md)
- [0011 — Auth hardening](decisions/0011-auth-hardening.md)
- [0012 — Leaderboards](decisions/0012-leaderboards.md)
- [0013 — Quilt solution model](decisions/0013-patches-solution-model.md) (historical filename; see [0017](decisions/0017-game-renaming.md))
- [0014 — Weave solution model](decisions/0014-wend-solution-model.md) (historical filename; see [0017](decisions/0017-game-renaming.md))
- [0015 — Static What’s New](decisions/0015-static-whats-new.md)
- [0016 — Encore Premium](decisions/0016-encore-premium.md)
- [0017 - Game renaming (Stitch / Quilt / Weave)](decisions/0017-game-renaming.md)
- [0018 - Beta tester early access](decisions/0018-beta-tester-early-access.md)
- [0019 - Account progress sync](decisions/0019-account-progress-sync.md)
- [0020 - Letter-guess family (Glyph)](decisions/0020-letter-guess-family.md)
- [0021 - Polar, Crest, Rung, and Needle](decisions/0021-polar-crest-rung-needle.md)
- [0024 - Pokémon battle family (Summit)](decisions/0024-pokemon-battle-family.md)
- [0025 - Atlas geography family](decisions/0025-atlas-geography-family.md)

## Game build plans

- [Atlas](atlas-build-plan.md)
- [Kinship](kinship-build-plan.md)

## API reference

Generated via TypeDoc: `npm run docs:api` → [generated/api/](generated/api/).

## What’s New / release notes

- Player surface: [`/whats-new`](../apps/web/public/whats-new.json) (static JSON).
- Draft: `npm run release:board` → `docs/herald-draft.md` (gitignored).
- Publish: `npm run release:board -- --approve` merges into `apps/web/public/whats-new.json`.
