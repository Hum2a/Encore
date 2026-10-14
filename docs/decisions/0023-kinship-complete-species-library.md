# 0023: Kinship complete species library and fluid tree

Status: accepted. Date: 11 October 2026.

## Context

Kinship's initial 149-species answer catalogue also restricted guesses. Players now need every available animal species, including names without English equivalents, and a branching diagram with smoother motion and navigation. Previously published generation and dated puzzles must remain unchanged.

## Decision

Keep the immutable v1 answer pool, generator and practice catalogue. Expand the guess library to every accepted species in Animalia in the pinned GBIF Backbone 2023-08-28 bulk release. Include scientific synonyms and Encore's existing common names/aliases. Scientific names identify entries without a curated common name. This is complete coverage of that source release, not a claim to include every species ever described or future taxonomic revisions.

Store the frozen full library in gzip JSON assets under `/catalogues/kinship-library/gbif-2023-08-28-v1/`, separate from JavaScript bundles. A two-character word-prefix index supports scientific genera, epithets and synonyms. Species records are partitioned by numeric id modulo 1024. Fetch only the relevant index and selected species shard, with debounce, integrity checking and a bounded memory cache. No live GBIF calls occur during play.

The package contains a compact root and source metadata. The larger manifest, fetched on demand, has SHA-256 file digests and a Merkle root for each species shard. Its own digest is pinned in the package. A selected record carries its leaf index, shard count and sibling hashes through both the species tree and the tree of shard roots. The synchronous game module verifies that record against the single frozen root before accepting a non-curated guess. Saves include this compact witness, so replay validation, taxonomy feedback and rendering do not depend on mutable caches or network availability. Changes to names, ancestry, counts or witness positions fail validation. This does not make client-side play a server-authoritative anti-cheat protocol.

`scripts/kinship-library.mjs` reads the pinned GBIF simple dump, validates the source schema, keeps accepted animal species, resolves ranked ancestry, indexes synonyms and writes a new library directory and manifest. It refuses to overwrite either output. Curated v1 spellings and lineages take precedence for the existing 149 species. No database migrations, auth changes or runtime secrets are required. The data retains the backbone's CC BY 4.0 attribution and source link.

The game module also supplies a compact layout from revealed nodes only, collapsing unbranched intermediate ranks. The renderer draws curved SVG edges and positioned labels, animates layout changes using animation frames, and offers drag pan, zoom buttons, keyboard navigation and Fit tree. The table and textual feedback remain available. Motion respects reduced-motion preferences, and shared ancestry is labelled in text as well as colour. Tree pan uses the shared Pointer Events adapter's generic drag callback with React path tracking disabled. No engine-core changes or parallel input handlers are introduced.

## Consequences

The full species assets are materially larger than the original curated data and are part of the static deployment. Players fetch small portions on demand; browsing every species does not load the entire source. Familiar guesses remain available when the wider library is unavailable. Newly selected wider-library species require their first record fetch; already saved guesses restore offline using their verified witnesses.

The public game uses Encore's own colours, fonts and copy. The reference informs the branching interaction and layout, while its names, assets, logos, encyclopaedia text and animal list are not copied.

Future source updates need a new version/path and retained manifest verification for existing saves. Future answer-pool expansion also requires a separate generator version and explicit historical routing; the enlarged guess library alone does not alter published v1 answers.

Sources: [GBIF bulk release documentation](https://hosted-datasets.gbif.org/datasets/backbone/README.html), [GBIF Backbone Taxonomy](https://doi.org/10.15468/39omei), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
