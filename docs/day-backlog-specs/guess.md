# Guess-family specs

Design notes only. Letter, kinship, and geography guesses stay fair-day picks from frozen lists. `solve` / `isUnique` stay trivial checks on a valid puzzle, as they are for Glyph, Kinship, and Atlas today.

## GL17 - Brief

Brief is a 4-letter sibling in the letter-guess family. The player has a short row, a small guess budget, and the same three marks: correct, present, absent. The fantasy is a faster daily that still punishes a wasted guess, with its own streak and its own archive.

The name is Brief. It is not a `*dle` name and not a rename of Glyph. Glyph stays the 5-letter ladder (Classic through the multi-board presets). Brief has its own `gameId`, its own answer list, and its own validity list, frozen at its own generator version. Colours stay `--encore-success` and `--encore-glyph-present`. Share squares may use the common Unicode blocks. Home ledes may say "Like Wordle" only as family orientation, never as this game's title.

`dailySeed('brief', isoDate, difficulty)` picks the secret. The same seed and version always pick the same word. The list hash is part of the pinned version. A list edit is a new version and a UTC cut-over, not a silent rewrite of today's secret. Practice uses `practiceSeed` and never writes the daily.

Do not build the module or the list in this pass. Do not slice Glyph's 5-letter dictionary down to 4 letters and call it Brief. Do not share streaks, catalogues, or play-state keys with Glyph Classic.

## GL18 - audio marks

A player who wants ears can hear the mark after a guess: one pitch for correct, another for present, a third for absent, in row order. The fantasy is checking a row without staring at colour, especially when a screen reader is already speaking the letters.

This is an optional ear on our marks. It does not copy a famous guess game's sound set, jingle, or keyboard. Default stays silent. The setting lives next to reduced motion and does not replace the visible mark or the screen-reader text.

Sounds are presentation. They are not inputs to `generate`, the word list, or the mark function. The same guess on the same secret yields the same marks with sound on or off. Timing of playback must not feed the seed. Reduced motion does not change which tone plays; it only skips decorative animation around the tile.

Do not require audio to finish a daily. Do not add a music bed. Do not use pitch as the only mark: the tile still has a word (correct, present, absent) for the screen reader. Do not play a tone for invalid guesses that consume no turn.

## KN17 - Grove

Grove is a plant sibling of Kinship. The player guesses a species and learns the shared rank (kingdom down toward species) on a tree of plants. The fantasy is the same "how close was that branch?" feeling, on leaves and stems instead of animals.

The name is Grove. Kinship remains the animal tree. Grove has its own tree snapshot, its own common-name list, and its own `gameId`. Rank words stay the plain ranks we already use, plus letter badges where Kinship uses them. A fungus tree is a later sibling with its own name, not a silent half of Grove.

The daily species is a seeded pick from the frozen Grove pool. The same seed and tree version return the same species and the same distances. Tree edits append a version; old dailies keep the old snapshot. No `Math.random` in the pick.

Do not build the tree or the module here. Do not hang plants off the Kinship animal ids. Do not scrape a live taxonomy API at play time. Do not reveal the answer in the share card.

## KN18 - closest living relative

After a loss, Kinship can show a short card: the answer, the nearest species the player named, and the rank where those two split. The fantasy is leaving with a clear miss ("you were in the right order") instead of a bare reveal.

The card uses our tree and our rank language. It is not a nature-app "did you know" feed, and it does not link out to a third-party species page as the primary result. The wiki blurb, if opened, stays inside the board.

The relative is computed from the pinned tree and the guesses already stored. It does not change the secret, the seed, or the loss. Replaying the same guesses on the same tree version yields the same card. The card is shown only after give-up or a failed daily, never as a hint during the attempt.

Do not add a new scoring rule. Do not let the card offer a second official attempt. Do not invent a relative that is not in the pinned tree.

## AT15 - Plaza

Plaza is a cities daily in the geography family. The player names cities and reads proximity on the same heat scale Atlas uses for countries. The fantasy is a tighter map: neighbouring cities feel close, and a continent-sized miss feels far.

The name is Plaza, with its own `gameId` when it is built. Atlas remains countries (`scope: 'world-countries'`). Plaza does not reuse the Atlas answer id, streak, or catalogue. City names and coordinates are an Encore-curated frozen list. The globe stays the orthographic Encore map, not a photoreal product clone.

`dailySeed('plaza', ...)` picks one city from that list. Distance is a pure function of the pinned coordinates. The same seed and catalogue version always pick the same city. List changes are a new version with the old snapshot kept for archive dates.

Do not build Plaza in this pass. Do not add a city filter inside Atlas and call it the mode. Do not call a live geocoder. Capitals stay off the Atlas daily; Plaza's answer is the city itself, so a capital hint must not leak it.

## AT16 - Basin and Reach

Basin is an ocean puzzle: the answer is a named ocean or sea from a frozen list, and guesses are other waters, with proximity by pinned bounds. Reach is a region puzzle: the answer is a named region (a range, a coast, a basin on land) and guesses are other regions, not countries. Both sit in geography, each with its own `gameId` later. The fantasy is guessing a place that is not a country pin.

Atlas stays the country game. These are not "name the country that touches this water." A country guess list, flag, or capital does not solve them. Copy and heat legend are ours. No famous globe-game title, palette, or country list.

Each mode's secret is a seeded pick from its own frozen pool. Bounds used for distance ship with the catalogue version. The same seed and version produce the same answer and the same distances. Country geometry updates for Atlas do not silently move Basin or Reach answers.

Do not build either mode here. Do not overload Atlas `scope` without a new game id. Do not treat territories, disputed borders, or live news as the answer key.
