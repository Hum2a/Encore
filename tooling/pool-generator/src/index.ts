import { makeRng, retrySeed } from '@encore/engine-core';
import { encode, generatePuzzle, isUnique, weaveGameModule } from '@encore/game-weave';
import type { Difficulty } from '@encore/engine-core';

export const POOL_GENERATOR_READY = true;

export interface PoolEntry {
  readonly gameId: 'weave';
  readonly difficulty: Difficulty;
  readonly encodedPuzzle: string;
  readonly generatorVersion: number;
  readonly qualityScore: number;
  readonly seed: string;
}

export interface GeneratePoolOptions {
  readonly difficulty: Difficulty;
  readonly count: number;
  readonly seedPrefix?: string;
}

export function generatePoolEntries(opts: GeneratePoolOptions): PoolEntry[] {
  const prefix = opts.seedPrefix ?? 'weave-pool';
  const out: PoolEntry[] = [];
  let i = 0;
  let guard = 0;
  while (out.length < opts.count && guard < opts.count * 20) {
    guard += 1;
    const seed = retrySeed(`${prefix}:${opts.difficulty}`, i);
    i += 1;
    try {
      const rng = makeRng(seed);
      const { puzzle } = generatePuzzle({ seed, difficulty: opts.difficulty }, rng);
      if (!isUnique(puzzle)) continue;
      const grade = weaveGameModule.gradeDifficulty(puzzle);
      out.push({
        gameId: 'weave',
        difficulty: opts.difficulty,
        encodedPuzzle: encode(puzzle),
        generatorVersion: weaveGameModule.generatorVersion,
        qualityScore: grade.score,
        seed,
      });
    } catch {
      // retry
    }
  }
  if (out.length < opts.count) {
    throw new Error(`Pool generate produced ${out.length}/${opts.count} for ${opts.difficulty}`);
  }
  return out;
}

export function validatePoolEntry(
  entry: Pick<PoolEntry, 'encodedPuzzle' | 'generatorVersion'>,
): boolean {
  try {
    const puzzle = weaveGameModule.decode(entry.encodedPuzzle);
    if (puzzle.version !== entry.generatorVersion) return false;
    return isUnique(puzzle);
  } catch {
    return false;
  }
}
