# 15. Static What’s New for v1

Date: 2026-07-24

## Status

Accepted

## Context

Release notes need a player-facing surface without standing up a Herald CMS for launch.

## Decision

- Durable store is `apps/web/public/whats-new.json` (array of `{ version, date, added[], changed[], fixed[] }`, newest first).
- `npm run release:board -- --approve` (or CI with approval) merges/prepends the current version from changelog / Claude rewrite.
- SPA route `/whats-new` renders the JSON; optional unread via `localStorage` last-seen version.
- `HERALD_API_URL` remains reserved for a future remote editor; not required for v1.

## Consequences

- What’s New ships with the Worker static assets on each deploy.
- Editing published notes is a normal PR to the JSON file.
