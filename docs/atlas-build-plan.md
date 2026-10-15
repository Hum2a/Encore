# Atlas: complete build scope

Status: implemented locally as a public Encore game, requested 15 October 2026. Production deployment remains a separate release step.

## Product and rules

Atlas is Encore's original country proximity game. Find one hidden country with unlimited guesses. Each accepted guess records border-to-border distance and paints the country on an orthographic globe with a hotter colour the closer you are. Score is guess count. The source game's branding, text, code, assets and country list are not reused.

- Search names and curated aliases. Invalid and repeated guesses consume no turns. Giving up reveals the answer and records a loss.
- Optional hint reveals the continent once and does not consume a guess.
- Results reveal the country name and guess count. Sharing contains heat glyphs and counts, with no country names.
- v1 ships a single medium band and `scope: world-countries` for future geography variants.

## Country data

Natural Earth Admin 0 (public domain) via a pinned world-atlas@2.0.2 50m snapshot supplies geometry. Encore supplies names, aliases, continents and answer eligibility (UN members plus Taiwan, Kosovo, Palestine, Vatican City). Distances are frozen pairwise minima from sampled land borders; sub-50 km is treated as adjacent (0 km). Commit validated snapshots; never call a live map API during play. Rebuild with `npm run atlas:data -- --force` only when intentionally regenerating, then bump versions.

## Architecture and integration

1. `@encore/game-atlas`: frozen data, search, distance, seeded generation, play reducer, encoding and spoiler-free sharing. No engine-core changes.
2. Lazy Atlas renderer with combobox search, orthographic globe (d3-geo + TopoJSON), heat list, hint, give-up and colour-blind prefs.
3. New `geography` catalogue family (home tab **Geography**), registry, generate worker and host adapter.
4. Frozen practice catalogue, progress tracking, existing Premium endless gates and play/streak sync. No schema migration.

## Delivery checklist

- [x] ADR 0025 and Natural Earth data build (countries-v1, distances-v1, TopoJSON)
- [x] Deterministic v1 engine, fixtures, encoding, play and share tests
- [x] Geography family, registry, worker, intro and home styling
- [x] Board, globe, settings, host adapter
- [x] Catalogue JSON, progress wiring, e2e and what's-new
- [ ] Resolve repository release gates before deploying

Sources: Natural Earth (public domain), Encore-curated aliases. See [ADR 0025](decisions/0025-atlas-geography-family.md).
