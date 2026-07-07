# Encore documentation

![version](https://img.shields.io/badge/version-0.0.1-blue)

## Start here

| Doc                                                 | Description                           |
| --------------------------------------------------- | ------------------------------------- |
| [README](../README.md)                              | Quick start (`setup` → `dev`)         |
| [ENV.md](../ENV.md)                                 | Environment variables                 |
| [AGENTS.md](../AGENTS.md)                           | AI agent instructions (single source) |
| [Specification](<../encore-specification%20(1).md>) | Product & technical spec              |
| [Build prompts](<../encore-build-prompts%20(1).md>) | Phased implementation prompts         |

## Architecture decisions

See [decisions/](decisions/) for ADRs:

- [0001 — Record ADRs](decisions/0001-record-architecture-decisions.md)
- [0002 — Deterministic seed model](decisions/0002-deterministic-seed-model.md)
- [0003 — Own-generated vs mirror](decisions/0003-own-generated-vs-mirror.md)
- [0004 — npm workspaces](decisions/0004-npm-workspaces.md)
- [0005 — RLS scoping](decisions/0005-rls-scoping.md)

## API reference

Generated via TypeDoc: `npm run docs:api` → [generated/api/](generated/api/).

## Release notes

Draft Herald board entries: `npm run release:board` → `docs/herald-draft.md`.
