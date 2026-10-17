# 0025: Atlas geography family

Date: 2026-10-15

Status: accepted

## Context

Encore needs a daily country-guessing game with proximity feedback on a globe, as the first title in a new Geography home category. The familiar product is Globle; Encore's original game name is Atlas. Future continent, country and city variants will share the geography family without rewriting Atlas.

## Decision

Implement a standalone `@encore/game-atlas` module and a lazy web renderer, without engine-core changes or database migrations. Reuse the existing game host, play/streak APIs, progress sync, analytics, result sheets, catalogue and Premium endless gates. Add a public `geography` catalogue family with home tab label **Geography** (Encore wording; no third-party tab exception).

**Rules.** One mystery country per seed. Guesses are unlimited; score is guess count. Invalid and duplicate guesses consume no turns. Each miss records border-to-border distance (kilometres) and a pinned proximity heat value. Giving up ends the attempt as a loss and resets the daily streak. An optional hint reveals the target continent and does not consume a guess. Sharing exposes guess count and heat glyphs only - never country names. Day boundary is Encore UTC.

**Data.** Country names, aliases, continents and centroids are Encore-curated. Geometry and distance computation use a pinned Natural Earth Admin 0 snapshot (public domain). The v1 answer pool is UN member states plus documented extras (Taiwan, Kosovo, Palestine, Vatican City). Territories may render in a neutral colour when their sovereign is guessed; they do not change that sovereign's proximity colour. Published `countries-v1`, `distances-v1` and display TopoJSON are immutable; changes require a new catalogue version and retained decoding.

**Fair day.** Generation is a seeded pick from the frozen answer pool. `solve` / `isUnique` are trivial validation, as with Kinship and Glyph. The answer is locally inspectable; server-secret anti-cheat is out of scope.

**Presentation.** Interactive orthographic globe (D3-geo + TopoJSON), not a photoreal Three.js clone. Colour-blind high-contrast mode is a settings preference. Platform leaderboards remain elapsed-time + hints; player-facing score emphasises guess count.

Do not copy Globle code, copy text, colour schemes, country lists or assets.

## Addendum 2026-10-17

Continent dailies reuse this module. Each of Europe, Africa, Asia, North America, South America and Oceania is its own game id, streak and practice catalogue. The answer is drawn only from that continent. Guesses outside it do not count. The continent hint stays on world Atlas only. Card titles are the continent names. Routes stay namespaced (`/atlas-europe` and the same pattern). World Atlas seeds and encodings are unchanged.

## Consequences

Play requires no live map API or new secrets. Daily output is reproducible on web and worker clients. Geography is reserved for later scoped games (`scope: 'world-countries'` on Atlas puzzles). Existing Encore leaderboards are unchanged. Disputed borders follow the pinned Natural Earth view and Encore's documented extras list rather than live political negotiation.
