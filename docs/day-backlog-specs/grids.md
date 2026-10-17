# Grid specs

Design notes only. No generator change ships with these rows.

## ST16 - larger stitched regions

Stitch today is a single numbered path that fills one rectangle. A later difficulty can ask the player to close several regions on the same board: each region is its own numbered path, regions do not share a cell, and the union still covers the board. The fantasy is planning several stitches before committing the first line, the way a larger quilt panel is planned before the needle moves.

The genre is public-domain path fill. The product stays Stitch. Larger regions are a difficulty inside `stitch`, with the same rules card language (start, through each number in order, fill). Do not rename the mode after a published path-fill product, and do not import that product's clue art or sample boards.

`generate(seed, generatorVersion)` stays pure. The same seed and version must emit the same region count, the same numbers, and the same unique cover. `solve` still returns exactly one solution. A new region size is a new generator version with re-pinned fixtures, scheduled at a UTC cut-over. Archive dates keep the version they shipped with. This note does not bump the version.

Do not build the generator, the renderer, or a catalogue today. Do not change shipped Stitch output. Do not add a second input path: pointer input stays on `usePointerInput`, and any future keyboard extend/retract stays on the same actions. Do not offer an official undo that rewrites a completed daily.

## QU12 - Inlay

Quilt places rectangles. Inlay is a later cousin: the player covers the board with polyominoes whose shapes are given as clues, and every cell belongs to exactly one piece. The fantasy is fitting irregular scraps so the silhouette closes, with the same "this clue is spent" feeling Quilt already has for a rectangle.

Inlay is its own name and, when built, its own `gameId`. It is a polyomino cover with Encore clue grammar (a small shape diagram plus a cell count), unique solution, and Encore tokens. It does not use a famous packing title, that title's colour language, or its published puzzles.

Seeds use `dailySeed` / `practiceSeed` with the new id. Shape choice, placement, and the single solution are functions of `(seed, generatorVersion)` only. Catalogue tokens are frozen when a version ships. `Math.random` is out of the generator.

Do not build the module, the shape library, or the catalogue in this pass. Do not stretch Quilt's rectangle generator into free polyominoes under the Quilt id. Do not share a seed namespace with Quilt.

## WE12 - phrase-theme daily label

Weave's daily can wear a short phrase in the eyebrow ("market morning", "quiet harbour") so the day feels edited. The phrase is a label. The word list, the grid, and the paths stay the ones the seed already produced.

The label is editorial copy on our board. It does not turn Weave into a themed word-search product, and it does not pull a third-party theme calendar or word list. Home family ledes may stay plain. The phrase never becomes the game title.

The label is excluded from the word-list hash and from puzzle bytes that `solve` reads. Two builds with the same seed, generator version, and dictionary hash produce the same paths even if the phrase string differs. If a phrase is ever stored, it is display metadata with its own field, not an input to `generate`. Staff edits to the phrase must not invalidate an in-progress board or a streak.

Do not filter or reorder the dictionary to match the phrase. Do not bake the phrase into the seed. Do not require network to show the label: missing copy falls back to the bare daily title.

## GP19 - public launch for Lattice, Polar, Crest, Rung, Needle

Each beta grid already has a module, a flag, and a catalogue. Launch is the day a player without beta membership can open it from the catalogue. The fantasy is a normal Encore daily: rules card, one solution, streak, archive.

These are Encore names with Encore rules (digit grid, two-tone balance, non-attacking marks, one-letter steps, category fit). Launch copy describes those rules in our words. It does not use the common commercial titles for those genres, their logos, or their sample puzzles. Rung's 4-letter slice stays a copied word list inside Rung; it does not import Weave.

Flag flip to public is catalogue and copy only. Generator version, seeds, and encoded puzzles stay as shipped. The same `(seed, version)` keeps the same unique solution before and after the flip. Beta membership is not required after the flag is public. Staff do not inherit beta; the flag flip is what opens the game.

Per game, the checklist is: rules and About copy, catalogue status, home card, flag flip, and a smoke play of one archived daily. Do not edit generators, dictionaries, or catalogues to "polish" launch. Do not combine the five flags into one switch. Do not treat this note as the flip itself.

## GP20 - Cord

Cord is a fifth grid, later: a single closed loop along the lines between cells. Some cells carry a number. The number is how many of that cell's edges belong to the loop. The fantasy is drawing one fence that satisfies every count and returns to its start.

The genre is a numbered edge loop. The product name is Cord. Rules text, clue art, and catalogues are ours. A famous loop-grid title is not the name, the tutorial voice, or the source of puzzles.

`generate` is pure. The loop and the counts are fixed by `(seed, generatorVersion)`. Exactly one loop satisfies the counts. Seeds use a new `gameId` so Cord dailies do not collide with Stitch paths. Shipped grids do not change when Cord is added.

Do not build Cord in this pass. Do not implement it by relaxing Stitch into an edge loop. Do not add a second loop, a coloured rope, or a hint that reveals an edge on the official daily.
