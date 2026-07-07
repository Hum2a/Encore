# 4. npm workspaces monorepo

Date: 2026-07-07

## Status

Accepted

## Context

Encore is a multi-package product: web app, API worker, shared engine, UI kit, and offline tooling. We need a package manager and build orchestration strategy.

## Decision

Use **npm workspaces** with **Turborepo** for task caching and **TypeScript project references** for incremental `tsc -b` typechecking.

Layout:

- `packages/*` — shared libraries
- `apps/*` — deployable applications
- `tooling/*` — offline/CLI tools

Script naming follows `<domain>:<action>` (bare names only for top-level aggregates: `dev`, `build`, `check`, `ship-it`, `doctor`, `setup`).

## Consequences

- Single `npm install` at the root.
- Workspace packages reference each other via `*` version ranges.
- `turbo run build` respects dependency graph (`^build`).
- Reconciled from earlier pnpm drafts per spec v0.3.
