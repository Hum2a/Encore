# 0022: Kinship animal taxonomy game

Date: 2026-10-09

Status: accepted

## Context

Encore needs a public animal classification guessing game with daily, archive and practice play. Its original game name is Kinship. Existing Glyph support already provides terminal loss states and explicit hidden answers in `GameModule`.

## Decision

Implement a standalone `@encore/game-kinship` module and a lazy web renderer, without engine-core changes or database migrations. Use the existing game host, play/streak APIs, progress sync, analytics, result sheets, catalogue and Premium endless gates. Add a public animal-guess catalogue family.

Source taxonomic facts from a frozen GBIF Backbone Taxonomy snapshot under CC BY 4.0, with independently curated names, aliases and familiarity bands. The initial catalogue includes 149 species. Resolve exact synonyms to accepted species; omit missing intermediate ranks. The displayed tree is a simplified classification tree, not a divergence-time or genetic-similarity model. Keep attribution and species source links visible.

Generation and historical replay depend on immutable v1 data and order. Daily/practice answers use Encore's seeded PRNG. Catalogue tokens enumerate the frozen bands so each species occurs exactly once. Future changes require retained versioned snapshots and generation support. Unknown encodings and inconsistent saved feedback are rejected.

Guesses reveal the closest common taxon. Invalid and duplicate guesses consume no turns; a correct twentieth guess wins. Hints reveal the next undisclosed rank through genus and are recorded separately. Giving up ends the game as a loss. Sharing exposes only rank labels and counts. The visible tree includes guessed ancestry and only the revealed portion of the target branch during play.

## Consequences

Play requires no external taxonomy API, images or new secrets. Daily output is reproducible on web and worker clients. Snapshot size is bounded through shared taxon nodes. The answer is locally inspectable, as with Glyph; server-secret anti-cheat and competitive guess-ranking infrastructure are outside this build. Existing Encore leaderboards continue ranking by elapsed time and hints. Taxonomic source disagreements are documented rather than silently reconciled. Future data expansions must preserve old outputs.

See [complete scope](../kinship-build-plan.md) and [module documentation](../../packages/game-kinship/README.md).
