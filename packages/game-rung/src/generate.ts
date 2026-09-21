import {
  makeRng,
  retrySeed,
  type GenerateOptions,
  type Generated,
  type Rng,
} from '@encore/engine-core';
import { RUNG_WORDS } from './dictionary/words.js';
import { collectChains, neighbors } from './graph.js';
import {
  GENERATOR_VERSION,
  lengthForDifficulty,
  type RungPuzzle,
  type RungSolution,
} from './types.js';

function walk(rng: Rng, edges: number): string[] | null {
  let node = rng.pick(RUNG_WORDS);
  const path = [node];
  const seen = new Set<string>([node]);
  for (let step = 0; step < edges; step++) {
    const options = neighbors(node).filter((next) => !seen.has(next));
    if (options.length === 0) return null;
    node = rng.pick(options);
    seen.add(node);
    path.push(node);
  }
  return path;
}

export function generatePuzzle(opts: GenerateOptions): Generated<RungPuzzle, RungSolution> {
  const length = lengthForDifficulty(opts.difficulty);
  const edges = length - 1;
  const budget = 48;

  for (let attempt = 0; attempt < budget; attempt++) {
    const seed = attempt === 0 ? opts.seed : retrySeed(opts.seed, attempt);
    const rng = makeRng(seed);
    for (let walkN = 0; walkN < 40; walkN++) {
      const walked = walk(rng, edges);
      if (!walked) continue;
      const start = walked[0]!;
      const end = walked[walked.length - 1]!;
      const chains = collectChains(start, end, length, 2);
      if (chains.length !== 1) continue;
      const words = chains[0]!;
      const puzzle: RungPuzzle = {
        version: GENERATOR_VERSION,
        start: words[0]!,
        end: words[words.length - 1]!,
        length,
      };
      return { puzzle, solution: { words } };
    }
  }

  throw new Error(`Rung generation exhausted budget for seed ${opts.seed}`);
}
