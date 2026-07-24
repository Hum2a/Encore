import { fromCell } from './grid.js';
import { matchesClue, paintRegions, rectArea, rectsOverlap } from './rect.js';
import type { PatchesPuzzle, PatchesSolution, Rect } from './types.js';

export interface SolveResult {
  readonly solutions: PatchesSolution[];
  readonly forcedSteps: number;
  readonly backtrackDepth: number;
  readonly branchingFactor: number;
}

/** All rectangles containing the seed that match clue constraints. */
export function candidateRects(puzzle: PatchesPuzzle, clueIndex: number): Rect[] {
  const clue = puzzle.clues[clueIndex]!;
  const { rows, cols } = puzzle;
  const { row: sr, col: sc } = fromCell(clue.cell, cols);
  const out: Rect[] = [];

  if (clue.size != null) {
    // Factor size into (h,w) placements that contain the seed.
    for (let h = 1; h <= rows && h <= clue.size; h++) {
      if (clue.size % h !== 0) continue;
      const w = clue.size / h;
      if (w < 1 || w > cols) continue;
      for (let r0 = Math.max(0, sr - h + 1); r0 <= sr && r0 + h - 1 < rows; r0++) {
        for (let c0 = Math.max(0, sc - w + 1); c0 <= sc && c0 + w - 1 < cols; c0++) {
          const rect: Rect = { r0, c0, r1: r0 + h - 1, c1: c0 + w - 1 };
          if (matchesClue(rect, clue, cols)) out.push(rect);
        }
      }
    }
    return out;
  }

  for (let r0 = 0; r0 <= sr; r0++) {
    for (let r1 = sr; r1 < rows; r1++) {
      for (let c0 = 0; c0 <= sc; c0++) {
        for (let c1 = sc; c1 < cols; c1++) {
          const rect: Rect = { r0, c0, r1, c1 };
          if (matchesClue(rect, clue, cols)) out.push(rect);
        }
      }
    }
  }
  return out;
}

function isValidSolution(puzzle: PatchesPuzzle, regions: readonly Rect[]): boolean {
  if (regions.length !== puzzle.clues.length) return false;
  for (let i = 0; i < regions.length; i++) {
    if (!matchesClue(regions[i]!, puzzle.clues[i]!, puzzle.cols)) return false;
  }
  try {
    const grid = paintRegions(regions, puzzle.rows, puzzle.cols);
    for (let i = 0; i < grid.length; i++) {
      if (grid[i]! < 0) return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Exact-cover DFS. Returns up to `cap` solutions.
 */
export function solvePuzzle(puzzle: PatchesPuzzle, cap = 2): SolveResult {
  const n = puzzle.clues.length;
  const candidates = Array.from({ length: n }, (_, i) => candidateRects(puzzle, i));
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => candidates[a]!.length - candidates[b]!.length,
  );

  const placed: (Rect | null)[] = Array.from({ length: n }, () => null);
  const solutions: PatchesSolution[] = [];
  let forcedSteps = 0;
  let backtrackDepth = 0;
  let maxDepth = 0;
  let branchingSum = 0;
  let branchingCount = 0;

  function conflicts(rect: Rect, except: number): boolean {
    for (let i = 0; i < n; i++) {
      if (i === except) continue;
      const other = placed[i];
      if (other && rectsOverlap(rect, other)) return true;
    }
    return false;
  }

  function dfs(depth: number): void {
    if (solutions.length >= cap) return;
    maxDepth = Math.max(maxDepth, depth);
    if (depth === n) {
      const regions = placed.map((r) => r!);
      if (isValidSolution(puzzle, regions)) {
        solutions.push({ regions });
      }
      return;
    }

    const clueIndex = order[depth]!;
    const opts = candidates[clueIndex]!.filter((r) => !conflicts(r, clueIndex));
    branchingSum += opts.length;
    branchingCount++;
    if (opts.length === 1) forcedSteps++;
    if (opts.length === 0) {
      backtrackDepth++;
      return;
    }

    for (const rect of opts) {
      placed[clueIndex] = rect;
      dfs(depth + 1);
      placed[clueIndex] = null;
      if (solutions.length >= cap) return;
    }
  }

  dfs(0);

  return {
    solutions,
    forcedSteps,
    backtrackDepth: Math.max(backtrackDepth, maxDepth),
    branchingFactor: branchingCount === 0 ? 0 : branchingSum / branchingCount,
  };
}

export function solve(puzzle: PatchesPuzzle, cap = 2): PatchesSolution[] {
  return solvePuzzle(puzzle, cap).solutions;
}

export function isUnique(puzzle: PatchesPuzzle): boolean {
  return solve(puzzle, 2).length === 1;
}

export function solutionArea(solution: PatchesSolution): number {
  return solution.regions.reduce((sum, r) => sum + rectArea(r), 0);
}
