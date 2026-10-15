/**
 * Gauntlets (v2, section 9 #15): the challenge's `gauntlet.stages` trainers
 * (the Elite Four), then its own trainer (the champion), fought in order with
 * one six. HP and PP carry between battles (statuses clear; `restore` gives
 * back a share of max HP). Pure and simulator-free.
 *
 * State: won battles move to `state.cleared` (append-only), the play returns
 * to the lead phase for the next battle, and only the last battle ends it.
 * Battle k uses the puzzle's seeds for k = 0 and seeds derived from the
 * puzzle's AI seed for later battles, so every player meets the same rolls.
 */
import {
  aiSeedFrom,
  buildFormat,
  runtimeOptions,
  showdownSeedFrom,
  type BattleSetup,
  type CarrySlot,
  type ShowdownSeed,
} from '@encore/battle-engine';
import { makeRng } from '@encore/engine-core';
import { PLAYER_NAME, battleSetup } from './battle-setup.js';
import { battlePuzzle } from './draft.js';
import { levelUp, puzzleContext } from './generate.js';
import { summitContent, toBattleSet, type ContentRegistry } from './registry/content.js';
import { TIER_LEVEL_BOOST, tierAi } from './registry/difficulty.js';
import { engineModifiers } from './registry/refs.js';
import { getRuleset } from './registry/ruleset.js';
import type { FrozenTrainer } from './registry/schemas.js';
import { puzzleTier } from './tier.js';
import type { SummitPlayState, SummitPuzzle } from './types.js';

/** What the play state records about a gauntlet (set by the module at init). */
export interface GauntletShape {
  /** Battles in total (stages plus the champion). */
  readonly battles: number;
  /** Trainer Pokémon across every battle. */
  readonly foes: number;
  /** Share of max HP a fainted Pokémon returns with between battles (0 = stays down). */
  readonly revive?: number;
}

/** HP rules between battles. */
export interface GauntletRules {
  restore: number;
  revive: number;
}

/** The opponents in order (tier level boost applied), or null for a single battle. */
export function gauntletOpponents(
  content: ContentRegistry,
  puzzle: Pick<SummitPuzzle, 'challengeId' | 'contentVersion' | 'teamSetIds'> &
    Partial<Pick<SummitPuzzle, 'aiSeed' | 'tier'>>,
): ({ opponents: FrozenTrainer[] } & GauntletRules) | null {
  const context = puzzleContext(content, puzzle);
  const gauntlet = context.challenge.gauntlet;
  if (!gauntlet) return null;
  const boost = TIER_LEVEL_BOOST[puzzle.tier ?? 'medium'];
  const generation = getRuleset(context.challenge.ruleset).generation;
  const stages = gauntlet.stages.map((ref) => {
    const trainer = content.get('trainer', ref);
    return boost
      ? { ...trainer, team: trainer.team.map((set) => levelUp(set, boost, generation)) }
      : trainer;
  });
  return {
    opponents: [...stages, context.trainer],
    restore: gauntlet.restore,
    revive: gauntlet.revive ?? 0,
  };
}

/** The gauntlet shape for a puzzle, or undefined (one battle). */
export function gauntletShape(
  content: ContentRegistry,
  puzzle: SummitPuzzle,
): GauntletShape | undefined {
  try {
    const info = gauntletOpponents(content, puzzle);
    if (!info) return undefined;
    return {
      battles: info.opponents.length,
      foes: info.opponents.reduce((sum, t) => sum + t.team.length, 0),
      ...(info.revive ? { revive: info.revive } : {}),
    };
  } catch {
    return undefined;
  }
}

/** Index of the battle being played (0 = the first stage). */
export function stageOf(state: Pick<SummitPlayState, 'cleared'>): number {
  return state.cleared?.length ?? 0;
}

/** Battle and AI seeds for battle `stage` of a puzzle. */
export function stageSeeds(
  puzzle: Pick<SummitPuzzle, 'battleSeed' | 'aiSeed'>,
  stage: number,
): { battleSeed: ShowdownSeed; aiSeed: string } {
  if (stage === 0)
    return { battleSeed: [...puzzle.battleSeed] as ShowdownSeed, aiSeed: puzzle.aiSeed };
  const rng = makeRng(`gauntlet:${puzzle.aiSeed}:${stage}`);
  return { battleSeed: showdownSeedFrom(rng.fork('battle')), aiSeed: aiSeedFrom(rng.fork('ai')) };
}

/**
 * HP and PP carried into the current battle, by original team slot, from the
 * last cleared battle's final record (plus `restore`% of max HP for each
 * survivor). Null before the second battle.
 */
export function carryFor(
  state: Pick<SummitPlayState, 'cleared'>,
  rules: GauntletRules,
): CarrySlot[] | null {
  const last = state.cleared?.at(-1)?.turns.at(-1);
  if (!last) return null;
  const share = (maxhp: number, percent: number) => Math.floor((maxhp * percent) / 100);
  return [...last.snapshot.p]
    .sort((a, b) => a.slot - b.slot)
    .map((mon) => ({
      hp: mon.fainted
        ? rules.revive > 0
          ? Math.max(1, share(mon.maxhp, rules.revive))
          : 0
        : Math.min(mon.maxhp, mon.hp + share(mon.maxhp, rules.restore)),
      pp: mon.pp ? [...mon.pp] : [],
    }));
}

/** Team slots able to lead the current battle (every slot before the second battle). */
export function aliveSlots(state: SummitPlayState): number[] {
  const last = state.cleared?.at(-1)?.turns.at(-1);
  const size = battlePuzzle(state).teamSetIds.length;
  if (!last || state.gauntlet?.revive) return Array.from({ length: size }, (_, i) => i);
  return last.snapshot.p
    .filter((mon) => !mon.fainted)
    .map((mon) => mon.slot)
    .sort((a, b) => a - b);
}

/**
 * The worker setup for the play's current battle: `battleSetup` for an
 * ordinary challenge, or the current stage's trainer, seeds and carry-over
 * for a gauntlet.
 */
export function playSetup(
  state: SummitPlayState,
  content: ContentRegistry = summitContent,
): BattleSetup {
  const puzzle = battlePuzzle(state);
  const info = state.gauntlet ? gauntletOpponents(content, puzzle) : null;
  if (!info) return battleSetup(puzzle, state.lead, content);
  const stage = stageOf(state);
  const trainer = info.opponents[stage];
  if (!trainer) throw new Error(`Gauntlet battle ${stage + 1} does not exist`);
  const { team, challenge } = puzzleContext(content, puzzle);
  const seeds = stageSeeds(puzzle, stage);
  const ai = tierAi(trainer.ai, puzzleTier(puzzle), challenge.tiers);
  const modifiers = engineModifiers(challenge.modifiers);
  const carry = carryFor(state, info);
  return {
    engineVersion: puzzle.engineVersion,
    format: buildFormat(challenge.ruleset, modifiers),
    options: runtimeOptions(modifiers),
    seed: seeds.battleSeed,
    reportPp: true,
    p1: {
      name: PLAYER_NAME,
      team: team.map(toBattleSet),
      lead: state.lead,
      ...(carry ? { carry } : {}),
    },
    p2: {
      name: trainer.name,
      team: trainer.team.map(toBattleSet),
      lead: trainer.lead.policy === 'fixed' ? trainer.lead.slot : 0,
      ai: {
        profile: ai.profile,
        ...(ai.params ? { params: { ...ai.params } } : {}),
        seed: seeds.aiSeed,
      },
    },
  };
}

/** The trainer of the current battle (the challenge trainer outside gauntlets). */
export function currentTrainer(
  state: SummitPlayState,
  content: ContentRegistry = summitContent,
): FrozenTrainer {
  const puzzle = battlePuzzle(state);
  const info = state.gauntlet ? gauntletOpponents(content, puzzle) : null;
  return info?.opponents[stageOf(state)] ?? puzzleContext(content, puzzle).trainer;
}
