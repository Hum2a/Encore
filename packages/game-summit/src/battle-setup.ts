import {
  buildFormat,
  runtimeOptions,
  type BattleSetup,
  type ShowdownSeed,
} from '@encore/battle-engine';
import { puzzleContext } from './generate.js';
import { summitContent, toBattleSet, type ContentRegistry } from './registry/content.js';
import { engineModifiers } from './registry/refs.js';
import { tierAi } from './registry/difficulty.js';
import { puzzleTier } from './tier.js';
import type { SummitPuzzle } from './types.js';

/** Showdown name for the player side; the trainer side uses the trainer's name. */
export const PLAYER_NAME = 'Player';

/**
 * The worker's `init` payload for a puzzle and chosen lead. Pure and
 * simulator-free: everything comes from the pinned challenge content.
 */
export function battleSetup(
  puzzle: SummitPuzzle,
  lead: number,
  content: ContentRegistry = summitContent,
): BattleSetup {
  const { team, trainer, challenge } = puzzleContext(content, puzzle);
  if (!Number.isInteger(lead) || lead < 0 || lead >= team.length) {
    throw new Error(`Lead ${lead} is outside the team`);
  }
  const modifiers = engineModifiers(challenge.modifiers);
  // The tier's level boost is already in the trainer team (puzzleContext).
  const ai = tierAi(trainer.ai, puzzleTier(puzzle), challenge.tiers);
  return {
    engineVersion: puzzle.engineVersion,
    format: buildFormat(challenge.ruleset, modifiers),
    options: runtimeOptions(modifiers),
    seed: [...puzzle.battleSeed] as ShowdownSeed,
    p1: { name: PLAYER_NAME, team: team.map(toBattleSet), lead },
    p2: {
      name: trainer.name,
      team: trainer.team.map(toBattleSet),
      lead: trainer.lead.policy === 'fixed' ? trainer.lead.slot : 0,
      ai: {
        profile: ai.profile,
        ...(ai.params ? { params: { ...ai.params } } : {}),
        seed: puzzle.aiSeed,
      },
    },
  };
}
