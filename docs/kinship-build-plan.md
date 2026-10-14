# Kinship: complete build scope

Status: implemented locally as a public Encore game, requested 9 October 2026. Production deployment remains a separate release step.

## Product and rules

Kinship is Encore's original animal taxonomy guessing game. Find one hidden species in 20 guesses. Each accepted guess reveals the deepest shared classification with the answer: kingdom, phylum, class, order, family, genus, or species. This is a classification game, not an estimate of evolutionary time or genetic distance. The source game's branding, text, code, assets and animal list are not reused.

- Search common names, scientific names and curated aliases. Search the whole frozen catalogue, regardless of answer difficulty. Only exact catalogue species are accepted; ambiguous aliases require choosing a species.
- Invalid and repeated guesses consume no turns. A correct twentieth guess wins. Twenty wrong guesses lose. Give up reveals the answer and records a loss. Submitted guesses cannot be undone.
- Optional hints reveal the next unknown rank, through genus only. Hints are recorded separately, do not consume guesses, and appear in the spoiler-free share text.
- Every guess grows a classification tree. Shared ancestry is labelled in text as well as colour. A table provides an alternative view of the feedback. The hidden branch stops at the best revealed rank, never revealing deeper answer ancestry.
- Results reveal the common and scientific names, classification, guess count and hint count. Sharing contains rank feedback and a link, with no answer text.
- Easy, medium and hard select independently curated familiarity bands, with the same 20-guess budget. These bands measure familiarity, not a mathematical guarantee of difficulty.

## Animal data

Use a deliberately curated, separately sourced catalogue spanning mammals, birds, reptiles, amphibians, fish and invertebrates. GBIF Backbone Taxonomy supplies accepted species identifiers and ranked lineages. Encore supplies its own common names, aliases and familiarity bands. Attribute the backbone under CC BY 4.0, link each species to its source, and retain retrieval date and dataset identity.

Commit a validated snapshot; never call GBIF during play or generation. Reject non-exact matches, non-animal entries, synonyms without accepted resolution, paths without kingdom/genus/species and duplicate species. Omit intermediate ranks absent from the source. A maintenance importer creates a new snapshot file and refuses to overwrite an existing one. Published v1 ordering, identifiers, aliases, answer bands and lineages are immutable. Changes require a new data/generator version plus retained v1 support, fixtures and catalogue.

## Architecture and integration

1. Add `@encore/game-kinship`: frozen data, name search, taxonomy comparison, visible tree, seeded generation, state transitions, hints, strict encoding/decoding and spoiler-free sharing. Implement `GameModule` without changing engine-core. One explicit target species means exactly one solution, as with Glyph.
2. Add a lazy Kinship renderer using Encore tokens and `usePointerInput` for game pointer actions. Native text input and keyboard navigation support searching and selecting animals. Include responsive tree/table views, live feedback, help and source attribution.
   Extend ui-kit's generic pointer hit targets with optional rectangular bounds for search suggestions and buttons. Existing square grid snapping stays unchanged; engine-core stays unchanged.
3. Register in the web game registry and generation worker. Add an animal-guess family and public home card, intro and game links. Use the existing game host for daily/archive/practice seeds, saves, timers, stats, result sheets, analytics and account merge sync.
4. Extend the host's adapter branches for Kinship validation, lost results, sharing, hint/move counts and next-puzzle navigation. No taxonomy or scoring rules live in the host.
5. Create a frozen practice catalogue and integrate completion tracking, existing Premium endless gates, account sync and catalogue leaderboard token parsing. Existing generic API play/streak/progress tables already support game ids; no schema migration or new secrets are needed.

## Verification and acceptance

- Data tests: unique species ids, all ranked ancestry valid, sibling ancestry consistent, every difficulty nonempty, source metadata present and unambiguous exact lookup.
- Engine tests: pinned seeded fixtures, many-seed determinism, unique target, all-rank comparison, search aliases and ambiguity, immutable/rejected moves, duplicate handling, win on turn 20, loss/locked states, give-up, bounded hints, encoding validation, restored-state replay validation, tree spoiler boundaries and answer-free sharing.
- Integration tests: public registry access, worker generation registration, catalogue identity and progress scoring. Browser tests cover common/scientific search, keyboard and pointer selection, duplicate rejection, tree/table, hints, give-up, results, reload persistence and mobile accessibility.
- Run `npm run check`, `npm run test:ci`, `npm run build`, `rules:check`, `ignore:check` and `version:sync --check`. Report any baseline or environment failures accurately. Do not deploy or mutate production data as part of the local build.

## Explicit boundaries and release

This build includes all gameplay and existing Encore platform integration. It does not add animal photography, scraped encyclopedia prose, live taxonomy updates, custom leagues or a new competitive anti-cheat service. As with Glyph, answers are bundled for local play and can be inspected by a technically skilled player. Existing leaderboard integrity limits apply. Public launch uses normal Encore deployment after review of the completed change. Future catalogue expansions must preserve historical outputs.

## Delivery checklist

- [x] Independently curated and attributed animal data: 149 species and 482 ranked taxa.
- [x] Deterministic v1 engine, frozen fixtures, encoding, rules, solver and restored-state validation.
- [x] Public registry, daily and dated archive routes, three difficulty bands and random practice.
- [x] Search, keyboard/pointer selection, tree/table feedback, hints, give-up and win/loss results.
- [x] Frozen practice catalogue, Next navigation, completion tracking and leaderboard token support.
- [x] Local saves, existing account merge sync, timers, stats, analytics and spoiler-free sharing.
- [x] Encore styling, settings, source attribution, mobile and accessibility checks.
- [x] Documentation and maintenance import/catalogue scripts; no migration or new environment variables.
- [ ] Resolve repository release gates below before deploying.

## Verification record: 9 October 2026

The 11 October expansion adds the complete accepted Animalia guess library from the pinned GBIF bulk release, including scientific-only names and synonyms. Source assets are loaded on demand, with authenticated records retained in saves. Original v1 answers and catalogue ids remain unchanged. The redesigned diagram adds compact branch points, curved colour gradients, animated reflow, automatic mystery-branch focus, pan, zoom and keyboard controls. See ADR 0023 for the full library architecture and source/version boundaries.

The production build succeeds across all 18 workspaces, and TypeScript checking passes. The full unit suite passed all 72 test files (325 passed, 3 skipped). A subsequent saved-hint validation regression also passes; the final Kinship engine suite has 28 passing tests. The dedicated RLS check passes all 11 tests. Rules and ignore drift checks pass, and new/touched code passes focused lint and formatting checks.

All 16 Kinship browser tests pass on mobile and desktop, covering public access, scientific/common search, duplicate rejection, pointer hit targets, tree/table, hints, saved losses, result counts, catalogue/random Next navigation, difficulty URLs, spoiler boundaries and axe accessibility. Platform HTTP responses are mocked in these tests; they do not certify production account or database configuration.

The aggregate release commands are not all green:

- `npm run check` stops on existing lint errors in unrelated admin/catalogue/leaderboard code and the Glyph dictionary script. The whole-repository formatter also flags 229 existing files. This change does not bulk-reformat unrelated code.
- `npm run test:ci` hit a 5-second Stitch generation timeout during concurrent coverage. That test passed when rerun alone, and the full unit suite subsequently passed with one worker. The existing `/stub` accessibility tests fail on both screen sizes because the expected stub board never appears. The remaining aggregate browser/visual stages were not certified; Kinship has its own passing browser and accessibility coverage.
- The size gate remains over its 1,500 KB budget: a comparison build of unchanged HEAD measured 1,798 KB, and the Kinship build measured 1,942 KB, excluding catalogues. Kinship adds approximately 144 KB across the main/worker/renderer/CSS assets. The existing budget is unchanged.
- `node scripts/version-sync.mjs --check` reports root changelog drift on this Windows checkout. The existing sync script strips an LF-only shared heading before comparing CRLF content. No version or changelog changes are included here.

Release procedure: resolve those gates, review the final diff, deploy through Encore's normal staging workflow, check guest daily/archive/practice and signed-in merge sync against the deployed API, then deploy production. Kinship is marked `live` in the public catalogue and requires no beta membership.

Sources: [reference rules](https://metazooa.com/), [GBIF species API](https://techdocs.gbif.org/en/openapi/v1/species), [GBIF Backbone Taxonomy](https://doi.org/10.15468/39omei).
