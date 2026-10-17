import { aiSeedFrom, ENGINE_VERSION, showdownSeedFrom } from '@encore/battle-engine';
import { dailySeed, makeRng, retrySeed } from '@encore/engine-core';
import { dailyAttempt } from './daily-index.js';
import { checkBalance, type BalanceReport } from './balance.js';
import type { ContentRegistry } from './registry/content.js';
import { getRuleset } from './registry/ruleset.js';
import { TIER_LEVEL_BOOST } from './registry/difficulty.js';
import { calcStats } from './stat-calc.js';
import type {
  CompiledSet,
  FrozenChallenge,
  FrozenLocation,
  FrozenPool,
  FrozenTrainer,
} from './registry/schemas.js';
import { pickTeam, randomN } from './registry/team-strategy.js';
import { PUZZLE_VERSION, type SummitPuzzle, type SummitSolution } from './types.js';

/** Fair-day attempts: the base seed, then `retrySeed(seed, 1..31)`. */
export const MAX_FAIR_DAY_ATTEMPTS = 32;

export interface SummitContext {
  challenge: FrozenChallenge;
  pool: FrozenPool;
  trainer: FrozenTrainer;
  location: FrozenLocation;
}

/**
 * The challenge version to use. With a date: the version live that day, or
 * the earliest version for dates before its schedule starts (beta/dev).
 * Without a date (practice): the latest version. Catalogues store encoded
 * puzzles, so a later version never changes an existing catalogue entry.
 */
export function resolveChallengeVersion(
  content: ContentRegistry,
  challengeId: string,
  date?: string,
): FrozenChallenge {
  const versions = content.list('challenge').filter((c) => c.id === challengeId);
  if (versions.length === 0) throw new Error(`Unknown Summit challenge: ${challengeId}`);
  if (date === undefined) return versions[versions.length - 1]!;
  return content.challengeOn(challengeId, date) ?? versions[0]!;
}

export function contextFor(content: ContentRegistry, challenge: FrozenChallenge): SummitContext {
  return {
    challenge,
    pool: content.get('pool', challenge.pool),
    trainer: content.get('trainer', challenge.trainer),
    location: content.get('location', challenge.location),
  };
}

/**
 * The trainer's team for a puzzle: the frozen team, or with `randomFoe` the
 * same number of random sets from the challenge pool, drawn from the puzzle's
 * own AI seed (so every player gets the same foe) and sharing no species with
 * the player's six.
 */
export function foeTeam(
  context: Pick<SummitContext, 'challenge' | 'pool' | 'trainer'>,
  teamSetIds: readonly string[],
  aiSeed: string,
): CompiledSet[] {
  if (!context.challenge.modifiers.some((m) => m.kind === 'randomFoe')) {
    return [...context.trainer.team];
  }
  const byId = new Map(context.pool.sets.map((set) => [set.id, set]));
  const taken = new Set(teamSetIds.map((id) => byId.get(id)?.speciesId));
  const open = context.pool.sets.filter((set) => !taken.has(set.speciesId));
  return randomN(makeRng(`foe:${aiSeed}`), open, {
    kind: 'random-n',
    n: context.trainer.team.length,
  });
}

/** A set raised `by` levels (the hard tier), with its stats recalculated. */
export function levelUp(set: CompiledSet, by: number, generation: number): CompiledSet {
  const level = set.level + by;
  return {
    ...set,
    level,
    stats: calcStats(generation, {
      base: set.baseStats,
      ivs: set.ivs,
      evs: set.evs,
      level,
      nature: set.nature,
      ...(set.stats.hp === 1 ? { fixedHp: 1 } : {}),
    }),
  };
}

/**
 * Pinned challenge content plus the player's sets for a puzzle. The trainer
 * team is the day's foe at the puzzle's tier (random-foe sets, hard-tier
 * level boost), so the battle, the UI and the coach all see the same team.
 */
export function puzzleContext(
  content: ContentRegistry,
  puzzle: Pick<SummitPuzzle, 'challengeId' | 'contentVersion' | 'teamSetIds'> &
    Partial<Pick<SummitPuzzle, 'aiSeed' | 'tier'>>,
): SummitContext & { team: CompiledSet[] } {
  const challenge = content.get('challenge', {
    id: puzzle.challengeId,
    version: puzzle.contentVersion,
  });
  const context = contextFor(content, challenge);
  const byId = new Map(context.pool.sets.map((set) => [set.id, set]));
  const team = puzzle.teamSetIds.map((id) => {
    const set = byId.get(id);
    if (!set)
      throw new Error(`Set "${id}" is not in pool ${context.pool.id}@${context.pool.version}`);
    return set;
  });
  const foe =
    puzzle.aiSeed !== undefined && context.challenge.modifiers.some((m) => m.kind === 'randomFoe')
      ? foeTeam(context, puzzle.teamSetIds, puzzle.aiSeed)
      : context.trainer.team;
  const boost = TIER_LEVEL_BOOST[puzzle.tier ?? 'medium'];
  const trainer =
    foe === context.trainer.team && !boost
      ? context.trainer
      : {
          ...context.trainer,
          team: boost
            ? foe.map((set) => levelUp(set, boost, getRuleset(challenge.ruleset).generation))
            : foe,
        };
  return { ...context, trainer, team };
}

export interface SummitGenerated {
  puzzle: SummitPuzzle;
  solution: SummitSolution;
  /** 0-based attempt that produced the puzzle. */
  attempt: number;
  balance: BalanceReport;
}

/**
 * One generation attempt. `makeRng(attemptSeed)` forks in a pinned order:
 * `team` (challenge strategy), `battle` (4x16-bit Showdown seed), `ai`.
 * Attempt 0 uses the seed; attempts 1-31 use `retrySeed(seed, n)`.
 */
export function summitAttempt(
  content: ContentRegistry,
  challenge: FrozenChallenge,
  seed: string,
  attempt: number,
): SummitGenerated {
  const { pool, trainer } = contextFor(content, challenge);
  const generation = getRuleset(challenge.ruleset).generation;
  const rng = makeRng(attempt === 0 ? seed : retrySeed(seed, attempt));
  const team = pickTeam(rng.fork('team'), pool.sets, challenge.teamStrategy);
  const battleSeed = showdownSeedFrom(rng.fork('battle'));
  const aiSeed = aiSeedFrom(rng.fork('ai'));
  const foe = foeTeam(
    { challenge, pool, trainer },
    team.map((set) => set.id),
    aiSeed,
  );
  const balance = checkBalance(team, { ...trainer, team: foe }, generation, {
    // On draft days the player builds the six: composition checks do not apply to the offer.
    offer: challenge.teamStrategy.kind === 'draft',
  });
  return {
    puzzle: {
      version: PUZZLE_VERSION,
      challengeId: challenge.id,
      contentVersion: challenge.version,
      rulesetId: challenge.ruleset,
      modifiers: challenge.modifiers,
      engineVersion: ENGINE_VERSION,
      teamSetIds: team.map((set) => set.id),
      defaultLead: 0,
      battleSeed,
      aiSeed,
    },
    solution: { balanceScore: balance.score, balancePassed: balance.passed },
    attempt,
    balance,
  };
}

/**
 * Pure generation. Official dailies (`seed` is the day's `dailySeed`) whose
 * date is in the frozen pre-validated daily index (section 4.3) use the
 * attempt recorded there. Otherwise the first attempt passing every fair-day
 * check wins; after 32 attempts the highest-scoring attempt is accepted
 * (earliest on ties).
 */
export function generateSummit(
  content: ContentRegistry,
  challengeId: string,
  seed: string,
  date?: string,
): SummitGenerated {
  const challenge = resolveChallengeVersion(content, challengeId, date);
  if (date !== undefined && seed === dailySeed(challengeId, date, 'medium')) {
    const pinned = dailyAttempt(challenge.id, challenge.version, date);
    if (pinned !== undefined) return summitAttempt(content, challenge, seed, pinned);
  }
  let best: SummitGenerated | null = null;
  for (let attempt = 0; attempt < MAX_FAIR_DAY_ATTEMPTS; attempt++) {
    const candidate = summitAttempt(content, challenge, seed, attempt);
    if (candidate.balance.passed) return candidate;
    if (!best || candidate.balance.score > best.balance.score) best = candidate;
  }
  return best!;
}

/** Practice-only team roll: same fair-day loop with an optional strategy override. */
export function generateSummitPractice(
  content: ContentRegistry,
  challengeId: string,
  seed: string,
  teamStrategy?: 'random-n' | 'role-balanced',
): SummitGenerated {
  const base = resolveChallengeVersion(content, challengeId, undefined);
  const challenge =
    teamStrategy === undefined
      ? base
      : {
          ...base,
          teamStrategy:
            teamStrategy === 'role-balanced'
              ? ({ kind: 'role-balanced', n: 6 } as const)
              : ({ kind: 'random-n', n: 6 } as const),
        };
  let best: SummitGenerated | null = null;
  for (let attempt = 0; attempt < MAX_FAIR_DAY_ATTEMPTS; attempt++) {
    const candidate = summitAttempt(content, challenge, seed, attempt);
    if (candidate.balance.passed) return candidate;
    if (!best || candidate.balance.score > best.balance.score) best = candidate;
  }
  return best!;
}
