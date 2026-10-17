<p align="center">
  <a href="../README.md"><strong>Encore</strong></a>
</p>

<h1 align="center">Documentation</h1>

<p align="center">
  <img alt="version" src="https://img.shields.io/badge/version-0.1.0-blue">
</p>

<p align="center">
  <a href="../README.md">README</a>
  &nbsp;·&nbsp;
  <a href="../ENV.md">Environment</a>
  &nbsp;·&nbsp;
  <a href="../CONTRIBUTING.md">Contributing</a>
  &nbsp;·&nbsp;
  <a href="../SECURITY.md">Security</a>
</p>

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
| [Specification](<../encore-specification%20(1).md>) | Product and technical spec (filename legacy)    |
| [Build prompts](<../encore-build-prompts%20(1).md>) | Phased implementation prompts (filename legacy) |

Whole-product idea board (not a ship list): [day backlog](day-backlog.md).

## Games

| Game    | Spec                                | Notes                                                                                                                       |
| ------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Stitch  | [spec](../encore-stitch-spec.md)    | Path-fill                                                                                                                   |
| Quilt   | [spec](../encore-quilt-spec.md)     | Rectangle tiling                                                                                                            |
| Weave   | [spec](../encore-weave-spec.md)     | Word-path                                                                                                                   |
| Glyph   | [spec](../encore-glyph-spec.md)     | [ADR 0020](decisions/0020-letter-guess-family.md), [agent forum](glyph/agent-forum.md), [QoL backlog](glyph/qol-backlog.md) |
| Atlas   | [build plan](atlas-build-plan.md)   | Geography family                                                                                                            |
| Kinship | [build plan](kinship-build-plan.md) | Animal taxonomy                                                                                                             |
| Grove   | [build plan](grove-build-plan.md)   | Plant taxonomy, [ADR 0026](decisions/0026-grove-plant-taxonomy.md)                                                          |

## Summit

Summit (Pokémon battle family): [product specification](../encore-summit-spec.md), [build plan v3](summit-build-plan.md), [build prompts](../encore-summit-build-prompts.md), and [Summit-only IP exception](decisions/0003-own-generated-vs-mirror.md#addendum-2026-10-13).

|          |                                                                                       |
| -------- | ------------------------------------------------------------------------------------- |
| Engine   | [Battle engine API, worker protocol and tooling](../packages/battle-engine/README.md) |
| Content  | [Summit content system](../packages/game-summit/README.md)                            |
| New sets | [Generate more Summit sets](summit/generate-sets.md)                                  |
| Handoff  | [Summit agent forum](summit/agent-forum.md)                                           |
| Polish   | [Summit QoL backlog](summit/qol-backlog.md)                                           |

Implemented foundation: authoring format, `summit:content` compiler, freezing, coverage gate, `summit:import`, `summit:assets` sprite mirror. v2 adds difficulty tiers, Gen 1 and Gen 4 challenges, the gauntlet, the dex, the custom set builder and optional server verification (`summit:verify`).

## Architecture decisions

| ADR                                                     | Decision                                                                                 |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [0001](decisions/0001-record-architecture-decisions.md) | Record ADRs                                                                              |
| [0002](decisions/0002-deterministic-seed-model.md)      | Deterministic seed model                                                                 |
| [0003](decisions/0003-own-generated-vs-mirror.md)       | Own-generated vs mirror                                                                  |
| [0004](decisions/0004-npm-workspaces.md)                | npm workspaces                                                                           |
| [0005](decisions/0005-rls-scoping.md)                   | RLS scoping                                                                              |
| [0006](decisions/0006-zip-solution-model.md)            | Stitch solution model (historical filename; see [0017](decisions/0017-game-renaming.md)) |
| [0007](decisions/0007-better-auth-identity.md)          | Better Auth identity                                                                     |
| [0008](decisions/0008-application-roles.md)             | Application roles                                                                        |
| [0009](decisions/0009-admin-panel.md)                   | Admin panel                                                                              |
| [0010](decisions/0010-first-party-analytics.md)         | First-party analytics                                                                    |
| [0011](decisions/0011-auth-hardening.md)                | Auth hardening                                                                           |
| [0012](decisions/0012-leaderboards.md)                  | Leaderboards                                                                             |
| [0013](decisions/0013-patches-solution-model.md)        | Quilt solution model (historical filename; see [0017](decisions/0017-game-renaming.md))  |
| [0014](decisions/0014-wend-solution-model.md)           | Weave solution model (historical filename; see [0017](decisions/0017-game-renaming.md))  |
| [0015](decisions/0015-static-whats-new.md)              | Static What's New                                                                        |
| [0016](decisions/0016-encore-premium.md)                | Encore Premium                                                                           |
| [0017](decisions/0017-game-renaming.md)                 | Game renaming (Stitch / Quilt / Weave)                                                   |
| [0018](decisions/0018-beta-tester-early-access.md)      | Beta tester early access                                                                 |
| [0019](decisions/0019-account-progress-sync.md)         | Account progress sync                                                                    |
| [0020](decisions/0020-letter-guess-family.md)           | Letter-guess family (Glyph)                                                              |
| [0021](decisions/0021-polar-crest-rung-needle.md)       | Polar, Crest, Rung, and Needle                                                           |
| [0024](decisions/0024-pokemon-battle-family.md)         | Pokémon battle family (Summit)                                                           |
| [0025](decisions/0025-atlas-geography-family.md)        | Atlas geography family                                                                   |

Full set: [decisions/](decisions/).

Stack: [technology-tree design and release contract](decisions/0027-stack-technology-tree.md).
Grove: [plant taxonomy](decisions/0026-grove-plant-taxonomy.md).

## API reference

Generated via TypeDoc: `npm run docs:api` → [generated/api/](generated/api/).

## What's New / release notes

|                |                                                                                   |
| -------------- | --------------------------------------------------------------------------------- |
| Player surface | [`/whats-new`](../apps/web/public/whats-new.json) (static JSON)                   |
| Draft          | `npm run release:board` → `docs/herald-draft.md` (gitignored)                     |
| Publish        | `npm run release:board -- --approve` merges into `apps/web/public/whats-new.json` |
