import type { Difficulty, DifficultyScore, SolveTrace } from '../game/types.js';

const BANDS: Record<string, [number, number]> = {
  easy: [0, 33],
  medium: [34, 66],
  hard: [67, 100],
};

/**
 * Map a solver trace to a difficulty score and band.
 */
export function gradeFromSolveTrace(trace: SolveTrace): DifficultyScore {
  const raw =
    trace.forcedSteps * 2 + trace.backtrackDepth * 5 + Math.max(0, trace.branchingFactor - 1) * 3;
  const score = Math.min(100, raw);
  const band = (Object.entries(BANDS).find(([, [lo, hi]]) => score >= lo && score <= hi)?.[0] ??
    'medium') as Difficulty;

  return { score, band, trace };
}
