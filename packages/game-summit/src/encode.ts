import { ENGINE_VERSION } from '@encore/battle-engine';
import { puzzleContext } from './generate.js';
import type { ContentRegistry } from './registry/content.js';
import { PUZZLE_VERSION, type SummitPuzzle } from './types.js';

/**
 * `S1|<challenge>|<content v>|<set ids>|<lead>|<seed x4>|<ai seed>[|<tier>]`, e.g.
 * `S1|summit|1|sceptile,lapras,swampert,starmie,rhydon,medicham|0|1,2,3,4|5:6:7:8`.
 * Ruleset, modifiers and engine version come from the pinned challenge and
 * this build's engine, so they are not repeated in the string. The tier
 * (`e` easy, `h` hard) is appended only off medium, so medium puzzles keep
 * their original encoding.
 */
const FORMAT =
  /^S1\|(summit(?:-[a-z0-9]+)*)\|([1-9]\d{0,5})\|([a-z0-9]+(?:-[a-z0-9]+)*(?:,[a-z0-9]+(?:-[a-z0-9]+)*){0,11})\|([0-5])\|(\d{1,5}(?:,\d{1,5}){3})\|(\d{1,5}(?::\d{1,5}){3})(?:\|([eh]))?$/;

const SEED_PART = (n: number) => Number.isInteger(n) && n >= 0 && n <= 65535;

export function encodeSummit(puzzle: SummitPuzzle): string {
  return [
    `S${puzzle.version}`,
    puzzle.challengeId,
    puzzle.contentVersion,
    puzzle.teamSetIds.join(','),
    puzzle.defaultLead,
    puzzle.battleSeed.join(','),
    puzzle.aiSeed,
    ...(puzzle.tier ? [TIER_CODE[puzzle.tier]] : []),
  ].join('|');
}

const TIER_CODE = { easy: 'e', hard: 'h' } as const;

/** Why a puzzle is not playable with this build's content and engine, or null. */
export function puzzleProblem(content: ContentRegistry, puzzle: SummitPuzzle): string | null {
  if (puzzle.version !== PUZZLE_VERSION) return `unsupported puzzle version ${puzzle.version}`;
  if (puzzle.engineVersion !== ENGINE_VERSION) {
    return `engine ${puzzle.engineVersion} does not match ${ENGINE_VERSION}`;
  }
  let context;
  try {
    context = puzzleContext(content, puzzle);
  } catch (error) {
    return (error as Error).message;
  }
  const { challenge } = context;
  if (puzzle.rulesetId !== challenge.ruleset) return 'ruleset does not match the challenge';
  if (JSON.stringify(puzzle.modifiers) !== JSON.stringify(challenge.modifiers)) {
    return 'modifiers do not match the challenge';
  }
  const expected =
    challenge.teamStrategy.kind === 'draft' ? challenge.teamStrategy.offer : challenge.teamSize;
  if (puzzle.teamSetIds.length !== expected) {
    return `team has ${puzzle.teamSetIds.length} sets, expected ${expected}`;
  }
  if (new Set(puzzle.teamSetIds).size !== puzzle.teamSetIds.length) return 'duplicate set ids';
  if (!Number.isInteger(puzzle.defaultLead) || puzzle.defaultLead < 0) return 'bad lead';
  if (puzzle.defaultLead >= puzzle.teamSetIds.length) return 'lead is outside the team';
  if (puzzle.battleSeed.length !== 4 || !puzzle.battleSeed.every(SEED_PART))
    return 'bad battle seed';
  const ai = puzzle.aiSeed.split(':').map(Number);
  if (ai.length !== 4 || !ai.every(SEED_PART)) return 'bad AI seed';
  if (puzzle.tier !== undefined && puzzle.tier !== 'easy' && puzzle.tier !== 'hard') {
    return 'bad difficulty tier';
  }
  return null;
}

/** Strict decode: unknown versions, challenges, content versions or sets are rejected. */
export function decodeSummit(
  content: ContentRegistry,
  encoded: string,
  expectedChallengeId?: string,
): SummitPuzzle {
  const version = /^S(\d+)\|/.exec(encoded)?.[1];
  if (version !== undefined && Number(version) !== PUZZLE_VERSION) {
    throw new Error(`Unsupported Summit puzzle version S${version}`);
  }
  const match = FORMAT.exec(encoded);
  if (!match) throw new Error('Invalid Summit puzzle encoding');
  const [, challengeId, contentVersion, ids, lead, seed, aiSeed, tier] = match as unknown as [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string | undefined,
  ];
  if (expectedChallengeId !== undefined && challengeId !== expectedChallengeId) {
    throw new Error(`Puzzle is for ${challengeId}, not ${expectedChallengeId}`);
  }
  let challenge;
  try {
    challenge = content.get('challenge', { id: challengeId, version: Number(contentVersion) });
  } catch {
    throw new Error(`Unknown Summit content version ${challengeId}@${contentVersion}`);
  }
  const puzzle: SummitPuzzle = {
    version: PUZZLE_VERSION,
    challengeId,
    contentVersion: challenge.version,
    rulesetId: challenge.ruleset,
    modifiers: challenge.modifiers,
    engineVersion: ENGINE_VERSION,
    teamSetIds: ids.split(','),
    defaultLead: Number(lead),
    battleSeed: seed.split(',').map(Number) as [number, number, number, number],
    aiSeed,
    ...(tier ? { tier: tier === 'e' ? ('easy' as const) : ('hard' as const) } : {}),
  };
  const problem = puzzleProblem(content, puzzle);
  if (problem) throw new Error(`Invalid Summit puzzle: ${problem}`);
  return puzzle;
}
