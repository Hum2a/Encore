# Kinship

Encore's original animal taxonomy guessing game. Find a hidden species in 20 guesses, following the closest shared taxonomic classification. Public routes: `/kinship`, `/kinship/archive`, `/kinship/practice`, `/kinship/catalogue` and `/kinship/settings`.

The module implements Encore's existing `GameModule`. It owns generation, validation, name lookup, feedback, hints, terminal state, sharing and the spoiler-safe tree model. The web renderer uses `usePointerInput` for pointer actions and native text/keyboard input for the accessible species combobox. The tree changes only on committed moves, with no drag overlay.

## Data and versions

149 species across three familiarity bands, backed by 482 ranked taxa. Snapshot `src/taxonomy-v1.json` was retrieved 9 October 2026 from [GBIF Backbone Taxonomy](https://doi.org/10.15468/39omei), dataset `d7dddbf4-2cf0-4f39-9b2a-bb099caae36c`, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Encore curated the species selection, common names, aliases and bands independently. Exact synonym matches are resolved to GBIF's accepted usage, preserving the queried scientific name as an alias. Every answer links to its GBIF species record.

This is a simplified ranked classification tree. Missing intermediate ranks are omitted, never invented. It does not measure genetic similarity, divergence time or exact evolutionary relationships. Classifications can differ from other taxonomies, including NCBI. No runtime external data calls or third-party tracking are used.

**Published v1 is immutable**, including snapshot order and answer bands. Do not regenerate or edit shipped data in place. Add a separate version, retain v1 decoding/generation and its practice catalogue, and pin regression fixtures when expanding the data. `scripts/kinship-taxonomy.mjs --output=<new-file>` validates exact source matches and ancestry and refuses to overwrite files. Its input is `data/animals-v1.txt`; use a separately versioned input/importer for future releases.

Encoding: `K1|1|difficulty|20|targetId`. Unsupported versions and non-catalogue targets are rejected. A target is explicit, so `solve(puzzle, 2)` returns exactly one species, as with Glyph. Answers are bundled for local play and are inspectable; this is not a server-secret competitive protocol.

Catalogue seeds `kinship:practice:kinship-cat-v1-{difficulty}-{index}` visit each animal in frozen band order. Other daily/practice seeds use `makeRng`. Generate the static catalogue with `npm run kinship:catalogue`; the catalogue is also checked against generation in tests.

## Play and platform

The guess library now covers every accepted animal species in GBIF's pinned 2023-08-28 bulk release, including scientific-only names and scientific synonyms. The original 149 familiar answers, their difficulty bands, daily outputs and catalogue ids remain immutable. The enlarged guess library is separate from generation.

Full data is stored as versioned gzip assets under `apps/web/public/catalogues/kinship-library/gbif-2023-08-28-v1`. Scientific genera, epithets and aliases are searchable through small word-prefix indexes. The client loads the manifest, a matching search shard and a selected species shard on demand, verifies SHA-256 digests, and keeps a bounded memory cache. Familiar names remain available locally when these assets cannot be fetched.

The game bundles only compact source metadata and one Merkle root. Wider-library guesses include an authenticated record and proofs through the species shard and the tree of shard roots. The engine verifies membership, recomputes feedback and copies immutable witness data into play state. Saved guesses therefore restore and validate without fetching library data. No live taxonomy requests occur during play.

The tree renderer uses a compact layout of revealed branch points, curved connectors, animated node movement, colour gradients and automatic focus on the mystery branch. Drag pan and keyboard navigation use the shared input adapter. Zoom and Fit tree offer a closer view or an overview; the table remains an accessible alternative. Reduced motion disables animation. No engine-core changes are required.

Maintain the complete library with `node scripts/kinship-library.mjs --input=<pinned-simple.txt.gz> --output=<NEW-directory> --manifest=<NEW-manifest.json> --root=<NEW-root.json>`. Obtain the source from [GBIF's release archive](https://hosted-datasets.gbif.org/datasets/backbone/2023-08-28/simple.txt.gz). This importer is pinned to that source format and edition. It refuses existing outputs. Future source editions need separate versions and retained verification roots. See [ADR 0023](../../docs/decisions/0023-kinship-complete-species-library.md).

Search the entire animal catalogue at every difficulty. Ambiguous exact aliases must be disambiguated by selecting a species. Unknown and duplicate guesses cost no turns. Submitted guesses cannot be undone. A correct twentieth guess wins; twenty misses or giving up loses. Hints advance to the next unrevealed classification, stop before the species, and are counted separately. Share text reports outcome, difficulty, ranks and hints without species names.

The shared host handles timers, IndexedDB, account merge sync, first-party analytics, statistics and results. Catalogue completion, existing Premium endless gates and catalogue leaderboards use Encore's existing tables and APIs; no schema or auth changes. In-progress and terminal saves are validated before restore. Kinship progress scoring makes terminal states win merge conflicts against unfinished attempts.

See [build scope](../../docs/kinship-build-plan.md) for acceptance criteria and release boundaries.
