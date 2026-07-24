import type { Difficulty, GenerateOptions, Generated, Rng } from '@encore/engine-core';
import { fromCell, toCell } from './grid.js';
import { rectArea, shapeOf } from './rect.js';
import { isUnique } from './solver.js';
import type { PatchesClue, PatchesPuzzle, PatchesSolution, Rect, ShapeClass } from './types.js';
import { GENERATOR_VERSION } from './types.js';

/** Product rule: regions smaller than 2 cells are not playable (no size-1 clues). */
export const MIN_REGION_AREA = 2;

export interface BandConfig {
  readonly size: number;
  readonly regionsMin: number;
  readonly regionsMax: number;
  readonly minArea: number;
  readonly stopProb: number;
}

export const BAND_CONFIG: Record<Difficulty, BandConfig> = {
  easy: { size: 5, regionsMin: 6, regionsMax: 10, minArea: MIN_REGION_AREA, stopProb: 0.35 },
  medium: { size: 6, regionsMin: 8, regionsMax: 14, minArea: MIN_REGION_AREA, stopProb: 0.28 },
  hard: { size: 7, regionsMin: 10, regionsMax: 16, minArea: MIN_REGION_AREA, stopProb: 0.22 },
};

function validCuts(
  rng: Rng,
  lo: number,
  hi: number,
  otherSpan: number,
  minArea: number,
): number[] {
  const cuts: number[] = [];
  for (let cut = lo; cut < hi; cut++) {
    const a = (cut - lo + 1) * otherSpan;
    const b = (hi - cut) * otherSpan;
    if (a >= minArea && b >= minArea) cuts.push(cut);
  }
  return rng.shuffle(cuts);
}

function partitionRect(
  rng: Rng,
  r0: number,
  c0: number,
  r1: number,
  c1: number,
  cfg: BandConfig,
  acc: Rect[],
): boolean {
  const h = r1 - r0 + 1;
  const w = c1 - c0 + 1;
  const area = h * w;

  if (area < cfg.minArea) return false;

  if (area === cfg.minArea) {
    acc.push({ r0, c0, r1, c1 });
    return true;
  }

  if (acc.length + 1 >= cfg.regionsMax) {
    acc.push({ r0, c0, r1, c1 });
    return true;
  }

  const hCuts = validCuts(rng, r0, r1, w, cfg.minArea);
  const vCuts = validCuts(rng, c0, c1, h, cfg.minArea);
  const canSplit = hCuts.length > 0 || vCuts.length > 0;

  if (!canSplit || (rng.next() < cfg.stopProb && area <= cfg.minArea * 6)) {
    acc.push({ r0, c0, r1, c1 });
    return true;
  }

  const tryH = hCuts.length > 0 && (vCuts.length === 0 || rng.next() < 0.5);
  if (tryH) {
    const cut = hCuts[0]!;
    return (
      partitionRect(rng, r0, c0, cut, c1, cfg, acc) &&
      partitionRect(rng, cut + 1, c0, r1, c1, cfg, acc)
    );
  }
  const cut = vCuts[0]!;
  return (
    partitionRect(rng, r0, c0, r1, cut, cfg, acc) &&
    partitionRect(rng, r0, cut + 1, r1, c1, cfg, acc)
  );
}

function regionsValid(regions: readonly Rect[], cfg: BandConfig): boolean {
  if (regions.length < cfg.regionsMin || regions.length > cfg.regionsMax) return false;
  return regions.every((r) => rectArea(r) >= cfg.minArea);
}

export function bipartition(rng: Rng, n: number, cfg: BandConfig): Rect[] {
  for (let attempt = 0; attempt < 64; attempt++) {
    const acc: Rect[] = [];
    const child = rng.fork(`part:${attempt}`);
    if (!partitionRect(child, 0, 0, n - 1, n - 1, cfg, acc)) continue;
    if (regionsValid(acc, cfg)) return child.shuffle(acc);
  }
  throw new Error('Patches bipartition failed to find valid partition');
}

function pickSeedCell(rng: Rng, rect: Rect, cols: number): number {
  const row = rng.int(rect.r0, rect.r1);
  const col = rng.int(rect.c0, rect.c1);
  return toCell(row, col, cols);
}

type RevealMode = 'both' | 'size' | 'shape';

function pickReveal(rng: Rng, difficulty: Difficulty): RevealMode {
  const roll = rng.next();
  if (difficulty === 'easy') return 'both';
  if (difficulty === 'medium') {
    if (roll < 0.55) return 'both';
    if (roll < 0.8) return 'size';
    return 'shape';
  }
  if (roll < 0.35) return 'both';
  if (roll < 0.7) return 'size';
  return 'shape';
}

function buildClues(
  rng: Rng,
  regions: readonly Rect[],
  cols: number,
  difficulty: Difficulty,
): PatchesClue[] {
  return regions.map((rect, i) => {
    const cell = pickSeedCell(rng.fork(`seed:${i}`), rect, cols);
    const mode = pickReveal(rng.fork(`reveal:${i}`), difficulty);
    const actual: ShapeClass = shapeOf(rect);
    const size = rectArea(rect);
    if (size < MIN_REGION_AREA) {
      throw new Error(`Region area ${size} below minimum ${MIN_REGION_AREA}`);
    }
    if (mode === 'both') return { cell, size, shape: actual };
    if (mode === 'size') return { cell, size, shape: 'any' as const };
    return { cell, size: null, shape: actual };
  });
}

export function generatePuzzle(
  opts: GenerateOptions,
  rng: Rng,
): Generated<PatchesPuzzle, PatchesSolution> {
  const cfg = BAND_CONFIG[opts.difficulty];
  const n = cfg.size;

  for (let attempt = 0; attempt < 48; attempt++) {
    const child = rng.fork(`gen:${attempt}`);
    let regions: Rect[];
    try {
      regions = bipartition(child, n, cfg);
    } catch {
      continue;
    }
    const clues = buildClues(child, regions, n, opts.difficulty);
    if (clues.some((c) => c.size != null && c.size < MIN_REGION_AREA)) continue;

    const puzzle: PatchesPuzzle = {
      rows: n,
      cols: n,
      clues,
      version: GENERATOR_VERSION,
    };
    const solution: PatchesSolution = { regions };

    for (let i = 0; i < clues.length; i++) {
      const { row, col } = fromCell(clues[i]!.cell, n);
      const r = regions[i]!;
      if (row < r.r0 || row > r.r1 || col < r.c0 || col > r.c1) {
        throw new Error('seed outside region');
      }
    }

    if (isUnique(puzzle)) {
      return { puzzle, solution };
    }
  }

  throw new Error(`Patches generation failed uniqueness for seed ${opts.seed}`);
}
