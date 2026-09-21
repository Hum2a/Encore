import { makeRng, type GenerateOptions, type Generated } from '@encore/engine-core';
import { NEEDLE_BANK } from './bank.js';
import { solve } from './solver.js';
import {
  choiceCount,
  GENERATOR_VERSION,
  shownCount,
  type NeedlePuzzle,
  type NeedleSolution,
} from './types.js';

export function generatePuzzle(opts: GenerateOptions): Generated<NeedlePuzzle, NeedleSolution> {
  const rng = makeRng(opts.seed);
  const shown = shownCount(opts.difficulty);
  const choicesN = choiceCount(opts.difficulty);
  const category = rng.pick([...NEEDLE_BANK]);
  const members = rng.shuffle([...category.members]).slice(0, shown);
  const decoys: string[] = [];
  for (const other of rng.shuffle([...NEEDLE_BANK])) {
    if (other.id === category.id) continue;
    if (members.every((word) => other.members.includes(word))) continue;
    decoys.push(other.label);
    if (decoys.length === choicesN - 1) break;
  }
  if (decoys.length !== choicesN - 1) {
    throw new Error(`Needle generation exhausted budget for seed ${opts.seed}`);
  }
  const choices = rng.shuffle([category.label, ...decoys]);
  const puzzle: NeedlePuzzle = { version: GENERATOR_VERSION, members, choices };
  const solutions = solve(puzzle, 2);
  if (solutions.length !== 1 || solutions[0]!.categoryId !== category.id) {
    throw new Error(`Needle puzzle is not unique for seed ${opts.seed}`);
  }
  return { puzzle, solution: solutions[0]! };
}
