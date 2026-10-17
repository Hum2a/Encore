# ADR 0026: Grove plant taxonomy

**Status:** Accepted
**Date:** 2026-10-17

## Context

Kinship (ADR 0022) is the animal taxonomy game. The guess-family backlog already named a plant sibling, Grove, and the public interaction people know from Metaflora is the reference for how a guess should feel: one mystery species, a shared rank, and a tree. Encore keeps its own name, copy, colours and plant list. Metaflora is only a home-tab label (ADR 0003 addendum, 2026-10-17).

## Decision

Grove is a standalone `GameModule` in `@encore/game-grove`. It is not a mode of Kinship, and this pass does not extract a shared taxonomy engine.

- **Answers** come from a frozen curated pool of 151 plants (`plants-v1` / `taxonomy-v1.json`), banded easy (60), medium (56) and hard (35). Familiarity is ours. A seeded `dailySeed('grove', isoDate, difficulty)` picks one species in that band. Catalogue tokens enumerate the band so each species appears once.
- **Classification** is a pinned GBIF Backbone snapshot (`2023-08-28`, CC BY 4.0, DOI `10.15468/39omei`), retrieved 2026-10-17. Ranks are kingdom, phylum, class, order, family, genus and species. In GBIF, a plant division is the phylum rank. Missing intermediate ranks are omitted.
- **Guesses** may be any accepted Plantae species in that same dump (kingdom key `6`). The guess library is a separate gzip shard set under `apps/web/public/catalogues/grove-library/` (446,842 accepted species in this pin), with a compact Merkle root in the package. A guess outside the curated pool carries a Merkle witness, is never the answer, and still reveals the shared rank. Fungi are out.
- **Play** allows 20 guesses. A hint reveals the next unrevealed rank through genus and does not spend a guess. `solve` and `isUnique` are validity checks. `generatorVersion` starts at 1. Share text is `Encore Grove` plus rank squares, with no species name.
- **Web** uses the existing host at `/grove`, with archive, practice and catalogue routes, and its own `--encore-grove-*` tokens.

No `engine-core` change and no database migration.

## Consequences

- Later curated-pool or tree edits append a version and keep the old snapshot for archive dates.
- The Plantae shard build is large and one-time. Play never calls GBIF.
- A library witness cannot satisfy `isCorrect`.
