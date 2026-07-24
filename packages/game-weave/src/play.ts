import { inBounds, isOrthAdjacent, isWalled, letterAt, neighbors, wallSet } from './grid.js';
import { solve } from './solver.js';
import type {
  Cell,
  InvalidReason,
  WeaveMove,
  WeavePlayState,
  WeavePuzzle,
  WeaveWordPath,
} from './types.js';

export function usedCells(state: WeavePlayState): Set<Cell> {
  const s = new Set<Cell>();
  for (const { path } of state.completed) {
    for (const c of path) s.add(c);
  }
  for (const c of state.activePath) s.add(c);
  return s;
}

export function remainingWords(state: WeavePlayState): string[] {
  const done = new Map<string, number>();
  for (const { word } of state.completed) {
    done.set(word, (done.get(word) ?? 0) + 1);
  }
  const out: string[] = [];
  const counts = new Map<string, number>();
  for (const w of state.puzzle.words) {
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  for (const [w, need] of counts) {
    const have = done.get(w) ?? 0;
    for (let i = have; i < need; i++) out.push(w);
  }
  return out;
}

function pathSpells(puzzle: WeavePuzzle, path: readonly Cell[]): string {
  return path.map((c) => letterAt(puzzle, c)).join('');
}

function isValidPrefix(spelled: string, remaining: readonly string[]): boolean {
  return remaining.some((w) => w.startsWith(spelled));
}

function matchingWord(spelled: string, remaining: readonly string[]): string | null {
  return remaining.find((w) => w === spelled) ?? null;
}

export function legalExtends(state: WeavePlayState): Cell[] {
  const { puzzle, activePath } = state;
  const walls = wallSet(puzzle.walls);
  const used = usedCells(state);
  const remaining = remainingWords(state);
  const out: Cell[] = [];

  if (activePath.length === 0) {
    const n = puzzle.rows * puzzle.cols;
    for (let c = 0; c < n; c++) {
      if (used.has(c)) continue;
      const letter = letterAt(puzzle, c);
      if (remaining.some((w) => w.startsWith(letter))) out.push(c);
    }
    return out;
  }

  const head = activePath[activePath.length - 1]!;
  const prefix = pathSpells(puzzle, activePath);
  for (const n of neighbors(head, puzzle.rows, puzzle.cols)) {
    if (used.has(n) || isWalled(walls, head, n)) continue;
    const next = prefix + letterAt(puzzle, n);
    if (isValidPrefix(next, remaining)) out.push(n);
  }
  return out;
}

function rejectReason(state: WeavePlayState, to: Cell): InvalidReason | null {
  const { puzzle, activePath } = state;
  if (!inBounds(to, puzzle.rows, puzzle.cols)) return 'off-grid';
  const used = usedCells(state);
  // Starting a new path: `to` must not be in completed (active is empty so used = completed)
  if (activePath.length === 0) {
    if (used.has(to)) return 'used';
    const remaining = remainingWords(state);
    if (!isValidPrefix(letterAt(puzzle, to), remaining)) return 'bad-prefix';
    return null;
  }
  const head = activePath[activePath.length - 1]!;
  if (!isOrthAdjacent(head, to, puzzle.cols)) return 'diagonal';
  if (used.has(to)) return 'revisit';
  const walls = wallSet(puzzle.walls);
  if (isWalled(walls, head, to)) return 'walled';
  const next = pathSpells(puzzle, activePath) + letterAt(puzzle, to);
  if (!isValidPrefix(next, remainingWords(state))) return 'bad-prefix';
  return null;
}

export function initPlay(puzzle: WeavePuzzle): WeavePlayState {
  return { puzzle, activePath: [], completed: [] };
}

export function applyMove(
  state: WeavePlayState,
  move: WeaveMove,
): { state: WeavePlayState; valid: boolean; solved: boolean; reason?: InvalidReason } {
  if (move.type === 'reset') {
    const next = { ...state, activePath: [] as Cell[] };
    return { state: next, valid: true, solved: isSolved(next) };
  }

  if (move.type === 'backtrack') {
    if (state.activePath.length === 0) {
      return { state, valid: false, solved: false, reason: 'at-start' };
    }
    const next = { ...state, activePath: state.activePath.slice(0, -1) };
    return { state: next, valid: true, solved: isSolved(next) };
  }

  let base = state;
  const reason = rejectReason(base, move.to);
  if (reason) {
    // Abandon the incomplete path and start elsewhere (LinkedIn Weave–style).
    if (base.activePath.length > 0) {
      const cleared: WeavePlayState = { ...base, activePath: [] };
      if (rejectReason(cleared, move.to)) {
        return { state, valid: false, solved: false, reason };
      }
      base = cleared;
    } else {
      return { state, valid: false, solved: false, reason };
    }
  }

  const activePath = [...base.activePath, move.to];
  const spelled = pathSpells(base.puzzle, activePath);
  const remaining = remainingWords(base);
  const word = matchingWord(spelled, remaining);

  let completed = base.completed;
  let nextActive = activePath;
  if (word) {
    const entry: WeaveWordPath = { word, path: activePath };
    completed = [...base.completed, entry];
    nextActive = [];
  }

  const next: WeavePlayState = { puzzle: base.puzzle, activePath: nextActive, completed };
  return { state: next, valid: true, solved: isSolved(next) };
}

export function isSolved(state: WeavePlayState): boolean {
  if (state.activePath.length !== 0) return false;
  if (state.completed.length !== state.puzzle.words.length) return false;
  const used = usedCells(state);
  return used.size === state.puzzle.rows * state.puzzle.cols;
}

export function hintMove(state: WeavePlayState): WeaveMove | null {
  if (isSolved(state)) return null;
  const forced = legalExtends(state);
  if (forced.length === 1) return { type: 'extend', to: forced[0]! };

  const solutions = solve(state.puzzle, 1);
  const sol = solutions[0];
  if (!sol) {
    if (state.activePath.length > 0) return { type: 'backtrack' };
    return null;
  }

  const used = new Set<Cell>();
  for (const { path } of state.completed) {
    for (const c of path) used.add(c);
  }

  // Finish active path if it matches a solution prefix
  if (state.activePath.length > 0) {
    const prefix = state.activePath;
    for (const { path } of sol.paths) {
      if (path.length <= prefix.length) continue;
      let match = true;
      for (let i = 0; i < prefix.length; i++) {
        if (path[i] !== prefix[i]) {
          match = false;
          break;
        }
      }
      if (match && !used.has(path[prefix.length]!)) {
        return { type: 'extend', to: path[prefix.length]! };
      }
    }
    return { type: 'backtrack' };
  }

  for (const { path } of sol.paths) {
    if (path.some((c) => used.has(c))) continue;
    return { type: 'extend', to: path[0]! };
  }
  return null;
}
