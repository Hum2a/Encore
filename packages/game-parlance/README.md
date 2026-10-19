# Parlance

A language-family guessing game in Encore's Trees collection. Find one mystery language in 20 guesses. Each submitted guess exposes its complete classification and the closest documented shared branch. Hints reveal the next branch without naming the answer. For isolates, one recorded hint reveals isolate status without adding a false family node or naming the language. Difficulty changes the target pool, never which guesses are allowed.

## Published edition 1

238 spoken languages, 36 top-level families and isolates, 408 classification nodes. A curated first edition, not every world language. Includes Europe, Asia, Africa, the Americas, Australia and Oceania. Every target has one catalogue replay, plus seeded dailies, archives and random practice. Familiarity bands are editorial gameplay choices, not measures of a language's value or complexity.

Source: Hammarström, Harald & Forkel, Robert & Haspelmath, Martin & Bank, Sebastian. 2025. Glottolog 5.2. Leipzig: Max Planck Institute for Evolutionary Anthropology. [Pinned CLDF dataset](https://github.com/glottolog/glottolog-cldf/tree/v5.2), [classification principles](https://glottolog.org/glottolog/glottologinformation), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Encore adaptations: target selection, familiarity bands, display names, aliases, navigation root and compressed unary classification steps. Attribution appears in the game and reference tree.

World languages is a navigation container, not a proposed ancestor. Isolates stand directly under it. A root-only match means no documented shared family in this edition. No Altaic, Nostratic, geographic, script-based or country-based grouping is introduced. Language/dialect boundaries follow this pinned source for consistent gameplay; they are edition-specific scholarly classifications, not judgments about identity or official status. Broader terms such as Chinese require selecting a specific listed variety. Source names are retained as aliases and metadata. Arabic resolves to Standard Arabic; Farsi identifies Iranian Persian. Contact, constructed and sign languages are outside v1 because a single genealogical tree does not adequately represent all of them.

The source paths are pruned to selected leaves. Family roots, familiar family labels (such as Germanic and Romance) and nodes where selected paths diverge are retained; unary intermediate steps are compressed without inventing relationships. This preserves distinguishing ancestors while reducing visual depth. Some subgroup labels with only one selected descendant are therefore not displayed. Every node links to its Glottolog entry.

## Frozen content

The ordered selection, aliases and bands are in data/selection-v1.json. data/sources-v1.json records citation, licence, upstream version and SHA-256 hashes of languages.csv and values.csv. content-v1.ts stores the adapted offline snapshot. Tests pin its complete content hash. Published ids, paths, names, aliases, row order and bands must not change. Expansion requires a new content edition and generator cut-over, retaining v1 decode and replay support.

Run npm run parlance:catalogue to rebuild the curated replay list. Runtime generation needs no network. The pure package owns search, feedback, hints, validation, seeded generation, tree layout and spoiler-free sharing. The renderer shares Kinship styling and the pointer hook. Saved state validation replays guesses and hints instead of trusting stored feedback.

Run `npm run parlance:source:check` to verify target metadata, aliases, families and every compressed relationship against the hash-checked upstream tables. It performs a read-only verification and never rewrites published content.
