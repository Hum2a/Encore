# New game specs

Design notes only. Original names only. No third-party puzzle titles in product copy. Each future game is its own `GameModule` unless the note says to fold it into an existing id. `generate(seed, generatorVersion)` is pure. Published puzzles have exactly one solution (`solve` returns one). No `Math.random` or `Date.now` on the generate path.

NG08 and NG11-NG16 are out of scope for this folder.

## NG01 - Ferry

Ferry is a river-crossing daily. A small cast (traveller, fox, grain, or an Encore cast with the same constraint shape) must all reach the far bank. The boat holds a limited number. Some pairs must not be left alone. The fantasy is the quiet "who goes back?" puzzle, finished in a few moves before breakfast.

Rules text is ours, with our cast names if we change the classic cast. The name is Ferry. We do not use a published puzzle's title, its cartoon cast, or its level pack. The lesson on the rules card is one illegal boat and one return trip, written in Encore sentences.

The graph of legal banks is finite. `generate` may only vary cast size or boat size by seed inside a pinned table. Solution means the single shortest sequence of crossings. A seed whose board has two shortest sequences is rejected inside `generate`, the same way other games reject a non-unique board. The same seed and version emit the same cast and the same sequence.

Do not build the module now. Do not simulate the crossing with wall-clock time. Do not add a hint that plays the solution on the official daily.

## NG02 - Margin

Margin is a fill-a-grid daily. Each row and each column has a clue: a run-length list in our grammar (`2 1` means a run of two, a gap, a run of one). The player paints cells until the runs match. The fantasy is reading the margin and discovering the picture, with our line-grid empty state if the picture is abstract.

The name is Margin. Clue grammar, picture catalogue, and colour are ours (ink on surface, accent only for the active clue). We do not use a famous picture-grid title, its font, or its licensed pictures.

`generate` builds a picture from a seeded, curated pool or a pure constructor, then derives clues. Exactly one fill matches the clues. Clue order is stable. A new picture set is a new generator version. The picture bytes are not a network fetch.

Do not build Margin now. Do not generate clues that admit two fills and then delete one at runtime. Do not ship copyrighted silhouettes.

## NG03 - Switchback

Switchback is a loop of one-way streets on a grid. Arrows sit on edges. The player orients each street so every junction is a single pass and the route closes. Some arrows are given. The fantasy is feeling the loop lock as the last ambiguous corner flips.

The name is Switchback. It is an original one-way loop, with our rules text. It is not a reskin of a published one-way or slither grid, and it does not share a name with Cord (GP20), which counts edges around cells. Switchback's clue is direction, not a number in the cell.

Orientation and givens come from `(seed, generatorVersion)`. Exactly one orientation closes a single loop and obeys the givens. Seeds use `gameId` `switchback`.

Do not build it now. Do not implement it by forking Cord or Stitch. Do not allow two disjoint loops to count as solved.

## NG04 - Census

Census asks which city belongs with which country, scored by Kinship-style ranks: same country, same region, same continent, far. The fantasy is a civic tree rather than a species tree.

Preferred fold: if the geography family can show those ranks on Plaza or Atlas without a new secret type, Census is a mode and this name stays a working title only. If the daily secret is a city-country pair with its own streak, Census gets its own `gameId` and its own frozen table. It does not replace Kinship.

The pair is a seeded pick from a pinned table. Rank distance is a pure lookup. The same seed and table version yield the same pair and the same distances. Atlas country-list edits do not move a shipped Census daily; the table snapshots the country id it needs.

Do not build it now. Do not query a live gazetteer. Do not mix species ranks and city ranks on one board.

## NG05 - Cadence

Cadence shows a short pattern of cells on a grid, hides it, and asks the player to tap those cells in order. Rounds lengthen. The fantasy is memory you can do on a muted phone. No audio is required to play or to know that a tap was right or wrong: a word and a mark carry the hit and the miss.

The name is Cadence. It is not a sound-memory product and not a titled electronic-memory toy. There is no required beep. Optional ticks, if they ever exist, stay behind the haptics or sound pref and are never the only signal.

The pattern is `makeRng(dailySeed('cadence', ...))` only. The same seed and version produce the same sequence. Input timing does not re-roll the pattern. Practice uses `practiceSeed`.

Do not build it now. Do not call the Web Audio API on the generate path. Do not fail a daily because sound did not load.

## NG06 - Folio

Folio shows a short original paragraph as loose sentences. The player orders them so the paragraph reads. The fantasy is editing a few lines until the story locks, in one sitting.

Sentences are written for Encore. They are not excerpts from books, songs, or other puzzle products. The name is Folio.

Order is the solution. `generate` either selects a staff paragraph by seed from a frozen bank or applies a seeded shuffle that `solve` uniquely undoes. The same seed and version always present the same sentences in the same scrambled order. Uniqueness: one order is accepted. Near-miss orders fail.

Do not build it now. Do not paste copyrighted prose. Do not accept two orders as correct.

## NG07 - Hinge

Hinge lays out clues in two columns. The player connects pairs until every clue is used once. A pair is legal only when the rule on the card says so (synonym, sum, category, or a single rule printed for that day). The fantasy is a clean matching with nothing left over.

The name is Hinge. One rule per daily, stated in our words. It is not a newspaper matching brand and not a dating metaphor in the UI.

The matching is a permutation. `generate` emits clues and exactly one perfect matching. The same seed and version emit the same clues. A second perfect matching is a generator bug, not a player choice.

Do not build it now. Do not leave an unused clue as a red herring on official puzzles. Do not mix two rules on one board.

## NG09 - Summit friend exhibition

A signed-in player can challenge a friend's already legal sandbox team in practice. The fantasy is one exhibition against a team you were shown, using your own legal sandbox six, with no streak on the line.

Practice only. The friend's team must already pass the pinned legality check for that sandbox generation. Official dailies, official journals, and the fair-day six are untouched. No full foe sets are added to official attempts by this mode; the exhibition foe is the team the friend chose to share, and that share is practice-scoped.

The exhibition seed is `practiceSeed`, not the daily seed. Replays of the exhibition re-simulate and hash-check like any other practice journal. Battle RNG still comes from `makeRng`. No `Math.random` in the worker. Sharing a team does not edit the friend's save.

Do not build matchmaking, a public ladder, or an official "vs friend" daily. Do not accept illegal pastes. Do not let this path restart or undo an official journal.

## NG10 - House

House is a weekly puzzle written by staff. The fantasy is one hand-set board, the same for everyone that week, still checked by the same uniqueness bar as a generated daily. The game id can be an existing grid (`stitch`, `quilt`, `weave`, or a later module) with a weekly slot, or a small House host that stores one authored puzzle. The name in the catalogue is House.

Staff write the board in our tools. They do not paste a famous puzzle's grid. Copy around it is original.

The published puzzle is frozen for that ISO week: same bytes for every player, `solve` length 1, generator version recorded even if the author placed every cell. A fix after publish is a new version and does not rewrite the week already solved. Seeds are not involved if the puzzle is fully authored; the content hash is the pin. If a seed is used to fill decoration only, it must not change the solution.

Do not build the authoring UI now. Do not ship a weekly that `solve` has not proved unique. Do not let House overwrite a day's generated archive.
