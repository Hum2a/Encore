# Encore — Stitch Game Specification (Phase 5)

> Implements the `GameModule` contract from `encore-specification.md` §7.4. **No `engine-core` changes** should be required — if one is, the contract was incomplete; fix the contract.
> Stitch is the first game and the reference implementation of the contract, the uniqueness harness, and the drag-trace renderer.
> **generatorVersion:** 2 · **Status:** v0.1

---

## 1. What Stitch is

A single continuous line that **fills every cell** of the grid, passing through the **numbered cells in ascending order**, moving only orthogonally, never crossing a **wall** and never crossing itself.

Formally: the solution is a **Hamiltonian path** over the grid graph (all cells, minus wall edges) whose **start** endpoint is the cell labelled **1** and whose **end** endpoint is the cell labelled **K** (the highest waypoint). Numbered waypoints appear along the path in **strictly increasing label order**. There are no cells after K — finishing the grid means finishing on the final number.

Why Stitch first: it establishes the **path-search solver** and the **drag-to-trace** interaction that Quilt and Weave both reuse.

---

## 2. Types (`packages/game-stitch`)

```ts
export type Cell = number; // flattened: r * cols + c

export interface StitchPuzzle {
  rows: number;
  cols: number;
  waypoints: Waypoint[]; // label 1..K; 1 and K sit on the two path endpoints
  walls: WallEdge[]; // blocked edges between orthogonally-adjacent cells
  version: number; // === generatorVersion it was made with
}
export interface Waypoint {
  cell: Cell;
  label: number;
} // labels are 1..K, contiguous
export interface WallEdge {
  a: Cell;
  b: Cell;
} // undirected; store canonical a < b

export interface StitchSolution {
  order: Cell[];
} // full path; order[0] === 1; order[n-1] === K; length === rows*cols

export type StitchMove =
  | { type: 'extend'; to: Cell } // extend the head to an adjacent, legal cell
  | { type: 'backtrack' } // undo the last cell
  | { type: 'reset' };

export interface StitchPlayState {
  puzzle: StitchPuzzle;
  path: Cell[]; // traced so far; path[0] is always the waypoint-1 cell
  // derived (memoised): visited:Set<Cell>, head:Cell, nextExpectedLabel:number, solved:boolean
}
```

Invariants: `walls` never contains an edge used by the intended solution; `waypoints` labels are contiguous `1..K` with label **1** on the path start and label **K** on the path end.

---

## 3. Generation (deterministic, pure)

`generate({ seed, difficulty })` → `Generated<StitchPuzzle, StitchSolution>`. All randomness from `makeRng(seed)` (engine-core) — nothing else.

**Step 1 — random Hamiltonian path (backbite).**
Seed with a boustrophedon "snake" path over the full `rows×cols` grid (always exists), then apply `~c · rows · cols` **backbite** moves to mix toward a random Hamiltonian path:

> From the active tail end `pn`, pick a random grid-neighbour `q = p_j` (every neighbour is already on the path since it's Hamiltonian). Add edge `(pn, p_j)`, remove edge `(p_j, p_{j+1})`; the tail segment `p_{j+1..n}` reverses. Each move preserves the Hamiltonian property and moves one endpoint.

Result `H` = the intended `StitchSolution` (`order`). Backbite uses the **full** grid graph (no walls), so `H` never uses a walled edge later.

**Step 2 — seed clues (dense, then minimise).**

- Place **label 1** at the start endpoint of `H` and ensure the **end endpoint** is also a clue (becomes label **K** after labelling by path order).
- Place a dense set of interior waypoints along `H` (e.g. at every few path positions and at "turn" cells), labelled by path order → guaranteed ascending.
- Optionally seed a few **walls** on non-`H` edges to encourage constrained boards.

**Step 3 — minimise to an elegant board.**
Greedily remove clues while the board stays unique (`isUnique`), re-labelling remaining waypoints `1..K'` by path order after each removal (**start and end endpoints are fixed and never removed**):

```
for each candidate waypoint (except start/end cells), in a seeded order:
    tentatively remove + relabel; if isUnique(puzzle) still holds, keep removed; else restore
repeat for walls
```

Stop removing once the per-band **minimum waypoint floor** (§8) is reached, so boards don't degenerate to "just the endpoints". This yields _just-barely-unique_ boards — the elegant Stitch aesthetic.

**Step 4 — difficulty gate (soft).**
Generation targets per-band size / waypoint / wall ranges (§8) up front. Product ships a **soft** gate (band ≈ size/clues/walls); `gradeDifficulty` is used for scoring/analytics, not a hard reseed loop (see ADR 0006).

**Uniqueness guarantee** lives in engine-core's harness: this whole flow only returns a board for which `solve(puzzle, 2).length === 1`.

---

## 4. Play semantics

The line always begins at the **waypoint-1** cell (`path[0]`). `applyMove`:

- **extend → `to`** is legal iff `to` is orthogonally adjacent to the head, the edge head–`to` is **not walled**, `to` is **unvisited**, and — if `to` is a waypoint labelled `L` — `L === nextExpectedLabel` (waypoints must be reached in order; you may not step onto a higher number early). On success push `to`; if it was the expected waypoint, `nextExpectedLabel++`.
- **backtrack** pops the head (never past `path[0]`).
- **reset** returns to `path = [waypoint1]`.

Illegal moves return `MoveResult.invalid` with a reason (`diagonal | walled | revisit | out-of-order | off-grid`) and **no state change** — the renderer turns this into feedback, not an error.

`isSolved(state)` ⇔ `path.length === rows*cols` (every cell visited). Order-correctness is already guaranteed by move validation, so a full path is necessarily a valid solution.

---

## 5. Solver & difficulty

**`solve(puzzle, cap=2)` — constrained Hamiltonian-path search.** DFS fixed to start at the label-1 cell, tracking `nextExpectedLabel`:

- Prune on stepping onto a waypoint `L ≠ nextExpectedLabel`.
- **Connectivity prune:** after each step, the unvisited cells reachable from the head must equal all unvisited cells (a flood-fill); if any unvisited cell is cut off, backtrack.
- **Degree/endpoint prune:** an unvisited cell with only one unvisited neighbour must be the path's free end; if two such "forced ends" appear, backtrack. A cell whose only exit is forced collapses the branch early.
- Stop as soon as `cap` solutions are found. `isUnique(puzzle)` = `solve(puzzle, 2).length === 1`.

On grids ≤ 8×8 (≤ 64 cells) with these prunes, counting is milliseconds.

**`gradeDifficulty(puzzle)`** consumes the solver trace (via engine-core's grader): total backtracks, maximum search depth before the first forced move, and average branching (cells with > 1 legal continuation). Buckets to Easy/Medium/Hard by per-game thresholds (§8). Difficulty is _reasoning effort_, not clue count — a sparse board with high branching is Hard.

---

## 6. GenerationStrategy → engine-core harness

Stitch supplies the four hooks the shared `makeUnique` (spec §7.4) expects, and drives its own minimisation on top:

| Hook                             | Stitch implementation                                                                                                  |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `buildFullSolution(rng)`         | backbite Hamiltonian path `H` (§3.1)                                                                                   |
| `deriveClues(H, rng)`            | label 1 at an endpoint + dense interior waypoints (+ optional non-`H` walls)                                           |
| `addConstraint(clues, rng)`      | add the next waypoint on `H` at a branch cell of an alternative solution, else a wall on an alternative's non-`H` edge |
| `cluesToPuzzle(clues)` / `solve` | build `StitchPuzzle` / §5 solver                                                                                       |

`generate()` uses `deriveClues` **densely** then **minimises** (remove-while-unique) rather than only adding, because minimisation produces cleaner boards; `addConstraint` remains the fallback path if minimisation under-constrains.

---

## 7. Hints

The board is unique, so the canonical solution `S` is cached. `hint(state)`:

- If the player's `path` is a **prefix of `S`** → return `{ kind: "reveal", cell: S[path.length] }` (the next correct cell).
- If the player has **diverged** (their legal-but-wrong path is not a prefix of `S`) → return `{ kind: "backtrack", toIndex: j }` where `j` is the last index matching `S` — i.e. "undo to here".
- Optional stronger tier for teaching: `{ kind: "forced", cell }` when the current head has exactly one legal continuation (a logically forced move), surfaced before falling back to reveal.

Hints never expose the whole solution; each call advances or corrects by one step. `hints_used` is recorded on the play.

---

## 8. Difficulty bands (defaults — confirm)

| Band   | Grid    | Waypoint floor | Walls | Solver signal                     |
| ------ | ------- | -------------- | ----- | --------------------------------- |
| Easy   | 5×5–6×6 | ~5–7           | 0–2   | shallow branching, few backtracks |
| Medium | 6×6–7×7 | ~5–6           | 2–5   | moderate branching                |
| Hard   | 7×7–8×8 | ~4–6           | 4–8   | deep branching / lookahead needed |

Counts are generation _targets_; the grader confirms the actual band and reseeds on a miss. Fewer waypoints on a larger open grid trend **harder** (more path freedom to reason through).

---

## 9. Rendering (`packages/ui-kit` renderer + `apps/web`)

Uses `usePointerInput` and `GridBoard` from ui-kit (spec §9) — one Pointer-Events codepath for touch/mouse/pen, 60 fps overlay.

**Board:** square, sized to `min(vw, available height)`; cells square, ≥ 44 px; `touch-action:none`, `user-select:none` on the board. Waypoints render their **number** (a non-colour cue); walls render as thick borders between the two cells. The traced line draws on the **separate SVG/canvas overlay** updated via `requestAnimationFrame` + coalesced pointer events — never a React re-render per `pointermove`.

**Interaction:**

- The line starts at **waypoint 1**; pressing elsewhere on an empty path pulses waypoint 1 rather than starting.
- **Drag-to-trace:** dragging into an adjacent legal cell extends; dragging back onto the previous cell **un-draws** (maps to `extend` / `backtrack`).
- **Tap-to-extend** fallback: tap an adjacent legal cell to extend (precision + a11y).
- Illegal move (`walled/diagonal/revisit/out-of-order`) → subtle shake + error haptic, no state change.
- On solve: full-grid fill detected → success animation + haptic; record the play; show time/streak/share.

**Accessibility:** keyboard cursor mode (arrows move a focus cell; Enter extends toward it if adjacent-legal); ARIA announces path length, next expected number, and solved state; colourblind-safe path colour with numerals as the primary waypoint cue; `prefers-reduced-motion` respected. Hint and Undo/Reset in the thumb-reachable bottom bar (mobile) / side panel (desktop).

---

## 10. encode / decode

Compact, URL-safe, stable — powers seed links, sharing, and stored refs. Encode `rows, cols, K`, waypoint `(cell,label)` list, and wall `(a,b)` list (varint-packed, canonicalised), then base64url. `decode` is the exact inverse; a round-trip must be identity. The encoding is versioned by `generatorVersion` so old links stay decodable.

---

## 11. Tests (`test:unit` / property / `test:e2e`)

**Property (per band, large seed sample):**

- **Uniqueness invariant:** `generate` ⇒ `solve(puzzle,2).length === 1`.
- **Determinism:** same seed ⇒ identical `encode(puzzle)`.
- **Solution validity:** intended `S` covers every cell once, hits waypoints in ascending order, crosses no wall, starts at label 1.
- **Minimality (sampled):** removing any single non-`1` waypoint (with relabel) breaks uniqueness — i.e. the board is at/near-minimal above the band floor.

**Solver:** hand-built boards with known unique solutions; assert exactly those; assert multi-solution boards return ≥ 2 at `cap=2`.

**Play:** `applyMove` rejects diagonal/walled/revisit/out-of-order and never mutates on reject; `isSolved` ⇔ full valid path; `backtrack` never passes `path[0]`.

**Hints:** on a valid prefix → correct next cell; on divergence → correct backtrack index; forced-move tier fires only when exactly one legal continuation exists.

**encode/decode:** round-trip identity over random puzzles.

**E2E (mobile + desktop, emulated touch):** drag-trace a generated daily to completion → solved + streak increments; tap-to-extend solves the same board; an illegal drag is rejected with feedback; refresh mid-solve resumes the partial path (IndexedDB); Hint advances exactly one cell.

**Golden snapshots:** a handful of fixed seeds → checked-in expected `encode(puzzle)` to catch generator drift / unintended version bumps.

---

## 12. Performance

Generation (backbite + minimise + grade) and solving both run in the **Web Worker**; target well under the 50 ms practice budget for Easy/Medium, and off-thread for Hard 8×8 so the UI never blocks. The rAF overlay keeps drag at 60 fps regardless of grid size in this range.

---

## 13. Phase 5 build prompt (Cursor)

> Prerequisite: P0–P4 complete. Global deliverables from `encore-build-prompts.md` apply (scripts, tests, docs/ADR, drift, no secrets).

```
Implement packages/game-stitch and its renderer, per encore-stitch-spec.md, against the engine-core GameModule
contract. Do NOT modify engine-core; if you think you must, stop and flag the contract gap.

Engine (packages/game-stitch):
- Types: StitchPuzzle, Waypoint, WallEdge, StitchSolution, StitchMove, StitchPlayState (spec §2).
- generate({seed,difficulty}): backbite Hamiltonian path (snake seed + ~c·N backbite moves, seeded RNG) →
  dense clues (label 1 on an endpoint) → minimise-while-unique with relabel down to the band floor →
  gradeDifficulty gate with bounded reseed. Pure/deterministic; only makeRng for randomness.
- solve(puzzle, cap=2): DFS from the label-1 cell with nextExpectedLabel pruning + connectivity flood-fill
  prune + degree/endpoint prune; stop at cap. isUnique = solve(p,2).length===1.
- gradeDifficulty via engine-core grader (backtracks, depth-to-first-forced-move, branching) → bands (spec §8).
- init/applyMove/isSolved/hint (spec §4, §7); encode/decode (spec §10, round-trip identity).
- Register the module in the game registry.

Renderer (packages/ui-kit + apps/web):
- Stitch cell renderer for GridBoard: waypoint numerals, wall borders, path overlay on the rAF SVG/canvas layer.
- Wire usePointerInput → extend/backtrack (drag-to-trace with back-track-undo) + tap-to-extend fallback;
  start locked to waypoint 1; illegal-move shake + error haptic; success animation + haptic on solve.
- Keyboard cursor mode + ARIA (path length, next number, solved); colourblind-safe (numerals as cue); reduced-motion.
- Hook GameHost so /:stitch (daily), /:stitch/practice, /:stitch/d/:date, /:stitch/archive all render Stitch; generation in the Web Worker; record plays via POST /v1/plays.

Tests: all of spec §11 — property (uniqueness, determinism, validity, sampled minimality), solver correctness,
play invariants, hints, encode/decode round-trip, golden snapshots, and E2E (mobile+desktop, emulated touch).
Add an ADR docs/decisions/0006-zip-solution-model.md (historical filename; see ADR 0017 for Stitch naming).
```

**Acceptance criteria**

- Every generated board across Easy/Medium/Hard passes the uniqueness property test; generation is deterministic per seed.
- The solver finds exactly the intended solution on generated boards and ≥ 2 on hand-built ambiguous boards.
- On mobile E2E: a daily solves by drag-trace and by tap-to-extend; illegal drags are rejected with feedback; refresh resumes; Hint advances one cell; solve increments the streak.
- No `engine-core` changes were needed. `check` + `test:ci` green; golden snapshots committed; ADR added.

---

## 14. Closed decisions (shipped)

1. **Grid sizes per band** — fixed **5×5 / 6×6 / 7×7** (Hard does not reach 8×8/9×9 in v2).
2. **Walls in v1** — **enabled** (off the intended path).
3. **Hint tiers** — forced-move + reveal + one-step backtrack **shipped**.
4. **Minimality target** — waypoint **floor + buffer** (not strict minimal).
5. **Difficulty gate** — **soft** (size/clue/wall targets); see ADR 0006.
6. **Daily seed source** — always `dailySeed(...)`; `daily_index` is archive/history metadata, not a generation override. Daily play-state keys include the UTC date and difficulty.
