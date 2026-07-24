# Encore — Patches Game Spec

> Own genre: rectangle-tiling exact cover. No third-party puzzle names, logos, colours, or content.

## 1. Mechanic

Partition an **N×N** grid into **axis-aligned rectangles** that cover every cell exactly once.

- **Clues (seeds):** each region has one seed cell with optional **size** (area = rows×cols) and/or **shape class** (`square` | `wide` | `tall` | `any`).
- **Play:** select a seed → set its rectangle by dragging to the opposite corner (or edge adjust). Undo / hint / reset match Zip.
- **Win:** every cell covered exactly once; each region is a rectangle matching its clue constraints.

## 2. Types

```ts
type Cell = number; // row * cols + col
type ShapeClass = 'square' | 'wide' | 'tall' | 'any';

interface PatchesClue {
  cell: Cell;
  size: number | null; // area; null = unconstrained
  shape: ShapeClass;
}

interface PatchesPuzzle {
  rows: number;
  cols: number;
  clues: readonly PatchesClue[];
  version: number;
}

/** Inclusive rectangle: top-left (r0,c0), bottom-right (r1,c1). */
interface Rect {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

interface PatchesSolution {
  /** One rect per clue, same order as puzzle.clues. */
  regions: readonly Rect[];
}

type PatchesMove =
  | { type: 'select'; clueIndex: number }
  | { type: 'setRect'; clueIndex: number; rect: Rect }
  | { type: 'clear'; clueIndex: number }
  | { type: 'undo' }
  | { type: 'reset' };

interface PatchesPlayState {
  puzzle: PatchesPuzzle;
  /** Parallel to clues; null = not placed. */
  regions: readonly (Rect | null)[];
  selected: number | null;
  history: readonly (readonly (Rect | null)[])[];
}
```

### Shape class rules

| Class    | Constraint            |
| -------- | --------------------- |
| `square` | `(r1-r0) === (c1-c0)` |
| `wide`   | `(c1-c0) > (r1-r0)`   |
| `tall`   | `(r1-r0) > (c1-c0)`   |
| `any`    | no shape constraint   |

Size, when present, must equal `(r1-r0+1) * (c1-c0+1)`.

## 3. Generation

- **Delivery:** client Web Worker + pure `generate(seed, version)` (Zip model), not Wend offline pool.
- **PRNG:** only `makeRng` from `@encore/engine-core`.
- **Pinned** `generatorVersion` (v1). Never mutate shipped output.
- **Algorithm:**
  1. Pick N from difficulty band (easy 5, medium 6, hard 7).
  2. Seeded recursive bipartition → rectangular partition covering the grid.
  3. Place one clue cell per region (seeded pick inside rect).
  4. Reveal size and/or shape by difficulty (harder → fewer explicit constraints, still unique).
  5. Discard if `solve(puzzle, cap=2).length !== 1`.
- **Budget:** soft retry via `retrySeed`; target &lt; ~50ms off-thread for easy boards on mid mobile.

### Difficulty bands (targets)

| Band   | N   | Regions (approx) | Clue style                         |
| ------ | --- | ---------------- | ---------------------------------- |
| easy   | 5   | 6–10             | size + shape almost always         |
| medium | 6   | 8–14             | mix; some size-only or shape-only  |
| hard   | 7   | 10–16            | sparser; more `any` + size or none |

**Minimum region area is 2** — never emit 1×1 regions or size-`1` clues.

Soft grade via `gradeFromSolveTrace` after uniqueness; band is primarily size + clue density (ADR).

## 4. Solver & uniqueness

- Exact-cover backtracking over candidate rectangles per clue (contain seed, match size/shape, no overlap).
- `isUnique` ⇔ `solve(puzzle, 2).length === 1`.
- Published puzzles must be unique; CI harness exercises generate + uniqueness samples.

## 5. Play UX

- Pointer Events only via `usePointerInput`.
- Region overlay via `requestAnimationFrame`, not React re-render per move.
- Select seed → drag to grow rect; placement is kept on release (size/shape soft until solved).
- Drag again from seed or region to resize in other directions; overlap / off-grid still rejected.
- Undo pops last committed region change; reset clears all placements.
- Hint places one correct region from the unique solution (prefer empty/wrong).
- Colourblind: shape via chip geometry (+ hatch for `any`); size via numeral — not colour alone.
- UI: dashed grid, solid coloured seed chips, region fill + border via rAF overlay; dashed border when size/shape not yet matched.

## 6. Encode / decode

Compact string `P1|N|clue;clue;…` where each clue is `cell:sizeOr-:shapeLetter`  
(`s` square, `w` wide, `t` tall, `a` any; `-` = null size).

## 7. Accessibility

- Seeds focusable; aria labels include size/shape.
- Region fills use hatch patterns keyed by clue index.
- Keyboard: arrow-focus seeds; Enter select; modifiers for clear (product shell).

## 8. Test plan

- Determinism: same `(seed, difficulty)` ⇒ identical encode.
- Uniqueness: sampled generates `isUnique === true`.
- Golden snapshots for fixed seeds.
- Play: setRect / undo / reset / isSolved / hint.
- Invalid: overlap, wrong size/shape, off-grid.

## 9. Non-goals (v1)

- Wend-style pool/cron
- Realtime multiplayer
- Copying any third-party art, colours, or puzzle instances
