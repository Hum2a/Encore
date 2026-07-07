import { cyrb53 } from './cyrb53.js';
import { mulberry32 } from './mulberry32.js';

/** Seeded random number generator — the only source of randomness in generation paths. */
export interface Rng {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform integer in [min, max] inclusive. */
  int(min: number, max: number): number;
  /** Pick one element uniformly. */
  pick<T>(items: readonly T[]): T;
  /** Fisher–Yates shuffle (new array). */
  shuffle<T>(items: readonly T[]): T[];
  /** Fork a child RNG from a derived seed string. */
  fork(label: string): Rng;
}

/**
 * Create a deterministic PRNG from a seed string (cyrb53 → mulberry32).
 */
export function makeRng(seed: string): Rng {
  const nextFloat = mulberry32(cyrb53(seed));

  const rng: Rng = {
    next() {
      return nextFloat();
    },
    int(min, max) {
      if (max < min) throw new RangeError('max must be >= min');
      const span = max - min + 1;
      return min + Math.floor(rng.next() * span);
    },
    pick(items) {
      if (items.length === 0) throw new Error('Cannot pick from empty array');
      return items[rng.int(0, items.length - 1)]!;
    },
    shuffle(items) {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        const tmp = copy[i]!;
        copy[i] = copy[j]!;
        copy[j] = tmp;
      }
      return copy;
    },
    fork(label) {
      return makeRng(`${seed}:${label}:${rng.int(0, 2 ** 30)}`);
    },
  };

  return rng;
}
