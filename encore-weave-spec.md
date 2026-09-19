# Encore — Weave Game Specification (Phase 7)

> Implements the `GameModule` contract. **Own genre / own puzzles** — public-domain word-path mechanics; no third-party art, colours, or puzzle feeds.
> **generatorVersion:** 1 · **Status:** v0.1

---

## 1. What Weave is

A **letter grid** with optional **wall edges**. The player traces **orthogonal** paths that spell words from a **hidden word bank** (length placeholders until found). Every open cell is used **exactly once** (exact cover). Words may be completed in **any order**. One active path at a time; backtrack undoes; completing a remaining answer **commits** that word.

Formally: given letters `L[cell]`, undirected wall edges, and multiset of answer words `W`, a solution is a set of cell-paths `{P_w}` such that:

- each `P_w` is an orthogonal path spelling `w` under `L`;
- paths are pairwise cell-disjoint;
- the union of paths equals every cell of the grid.

---

## 2. Types (`packages/game-weave`)

```ts
export type Cell = number; // r * cols + c

export interface WallEdge {
  a: Cell;
  b: Cell;
} // canonical a < b

export interface WeavePuzzle {
  rows: number;
  cols: number;
  letters: string; // length rows*cols, A–Z
  words: string[]; // answer bank (uppercase)
  walls: WallEdge[];
  version: number;
}

export interface WeaveWordPath {
  word: string;
  path: Cell[]; // length === word.length
}

export interface WeaveSolution {
  paths: WeaveWordPath[];
}

export type WeaveMove = { type: 'extend'; to: Cell } | { type: 'backtrack' } | { type: 'reset' };

export interface WeavePlayState {
  puzzle: WeavePuzzle;
  activePath: Cell[];
  completed: WeaveWordPath[];
}
```

---

## 3. Generation

`generate({ seed, difficulty })` is pure via `makeRng(seed)`. Used by the **offline pool** and as a deterministic fallback for practice/archive when a pool row is absent.

1. Band → grid size + word-count / wall targets (§8).
2. Pick answer-list words whose lengths sum to `rows*cols`.
3. Place each word as a self-avoiding orthogonal path covering the remaining cells (exact cover).
4. Add walls on unused edges (not used by any solution path).
5. Keep only if `solve(puzzle, 2).length === 1`.
6. Retry with `retrySeed` within a budget.

**Dictionaries:** SCOWL-derived lists vendored in-package — **answer** (mid-frequency, length 3–8) vs **validity** (larger) for the uniqueness solver. See ADR 0007.

---

## 4. Play

- **extend `to`:** if `activePath` empty, start on unused cell; else must be orthogonally adjacent, unwalled, unused, and letter-consistent with some remaining answer prefix. If extend is illegal but `to` is a legal **new** start, **abandon** `activePath` and start there. If the path exactly equals a remaining answer, **commit** (push to `completed`, clear `activePath`).
- **backtrack:** pop active path (no-op invalid at empty).
- **reset:** clear `activePath` only (completed words stay).

`isSolved` ⇔ all cells used and every answer word completed.

---

## 5. Solver & hints

DFS exact-cover of answers over the letter graph (walls removed). Cap solutions at `cap`. `isUnique` = `solve(_, 2).length === 1`.

**Hints:** forced single legal extend; else next cell on a canonical solution path for an unfinished word; else undo.

**`gradeDifficulty`:** solver-trace via `gradeFromSolveTrace`.

---

## 6. Encode

Compact base64url: version, rows, cols, letters ASCII, word count + words, walls. `MIN_DECODE_VERSION = 1`.

---

## 7. Pool & modes

Live daily / archive **play** uses `dailySeed(gameId, utcIsoDate, difficulty)` and client `generate`, same as Stitch. Daily saves are keyed by UTC date + difficulty.

`puzzle_pool` / `daily_index` remain ops tables (CLI `pool:generate`, admin Content). They are not fetched for player dailies. Practice uses catalogue tokens or `practiceSeed`.

---

## 8. Soft difficulty bands

| Band   | Grid | Words (approx) | Walls |
| ------ | ---- | -------------- | ----- |
| easy   | 4×4  | 3–5            | 0–2   |
| medium | 5×5  | 4–6            | 1–4   |
| hard   | 6×6  | 5–8            | 2–6   |

---

## 9. UI / a11y

- `GridBoard` + `usePointerInput` (one pointer codepath).
- **Hidden word bank:** length placeholders until found; reveal as coloured letter tiles + check (no spoilers beforehand).
- Completed words: distinct path colour, directional arrows on the stroke, green start check on the first cell, tinted cell fill.
- Words completable in any order; colourblind-safe + non-colour cues (checkmarks, length pills); cosmetics via `encore:weave:prefs`.
- Keyboard: arrows + Enter extend, U undo, H hint.

---

## 10. Closed decisions

1. Word bank hidden (length only) until found; any completion order; per-word coloured paths.
2. SCOWL-derived answer vs validity split (ADR 0007).
3. Soft bands; pool + seed fallback.
4. Own branding — no LinkedIn assets or puzzle feeds.
