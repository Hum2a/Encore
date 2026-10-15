import { dailySeed } from '@encore/engine-core';
import DAILY_STATS from './generated/daily-index-stats.json' with { type: 'json' };
import { checkBalance, type BalanceReport } from './balance.js';
import { dailyAttempt, dailyIndexKey } from './daily-index.js';
import { decodeSummit, encodeSummit } from './encode.js';
import {
  MAX_FAIR_DAY_ATTEMPTS,
  puzzleContext,
  resolveChallengeVersion,
  summitAttempt,
} from './generate.js';
import { summitContent, type ContentRegistry } from './registry/content.js';
import { getRuleset } from './registry/ruleset.js';
import type { SummitPuzzle } from './types.js';

export { buildSummitDex } from './admin-dex.js';

/**
 * `@encore/game-summit/admin`: staff tooling for `/admin/summit` (S11). Kept
 * off the browser barrel so the per-date simulated win rates
 * (`generated/daily-index-stats.json`, written by `npm run summit:daily-index`)
 * never reach the web bundle. Pure: no simulator.
 */
const STATS = DAILY_STATS as Readonly<Record<string, Readonly<Record<string, number>>>>;

/** Competent-bot win rate (0-1) simulated offline for a pinned daily, or null. */
export function simulatedWinRate(
  challengeId: string,
  version: number,
  date: string,
): number | null {
  return STATS[dailyIndexKey(challengeId, version)]?.[date] ?? null;
}

export interface SummitDayPreview {
  date: string;
  challengeId: string;
  contentVersion: number;
  /** The generation attempt that is (or would be) the day's battle. */
  attempt: number;
  /** True when the attempt comes from the frozen pre-validated daily index. */
  pinned: boolean;
  encoded: string;
  balanceScore: number;
  balancePassed: boolean;
  failedChecks: string[];
  /** Offline competent-bot win rate (0-1) for a pinned day, else null. */
  winRate: number | null;
  trainer: string;
  lead: string;
  team: string[];
}

function describe(
  content: ContentRegistry,
  puzzle: SummitPuzzle,
  balance: BalanceReport,
): Pick<
  SummitDayPreview,
  'balanceScore' | 'balancePassed' | 'failedChecks' | 'trainer' | 'lead' | 'team'
> {
  const context = puzzleContext(content, puzzle);
  const names = context.team.map((set) => set.name ?? set.species);
  return {
    balanceScore: balance.score,
    balancePassed: balance.passed,
    failedChecks: balance.checks.filter((c) => !c.passed).map((c) => c.id),
    trainer: context.trainer.name,
    lead: names[puzzle.defaultLead] ?? names[0] ?? '',
    team: names,
  };
}

/** The generated (not overridden) official battle for a date. */
export function summitDayPreview(
  date: string,
  challengeId = 'summit',
  content: ContentRegistry = summitContent,
): SummitDayPreview {
  const challenge = resolveChallengeVersion(content, challengeId, date);
  const seed = dailySeed(challengeId, date, 'medium');
  const pinned = dailyAttempt(challenge.id, challenge.version, date);
  let generated = pinned === undefined ? null : summitAttempt(content, challenge, seed, pinned);
  if (!generated) {
    for (
      let attempt = 0;
      attempt < MAX_FAIR_DAY_ATTEMPTS && !generated?.balance.passed;
      attempt++
    ) {
      const candidate = summitAttempt(content, challenge, seed, attempt);
      if (!generated || candidate.balance.score > generated.balance.score) generated = candidate;
    }
  }
  const { puzzle, attempt, balance } = generated!;
  return {
    date,
    challengeId: challenge.id,
    contentVersion: challenge.version,
    attempt,
    pinned: pinned !== undefined,
    encoded: encodeSummit(puzzle),
    winRate: pinned === undefined ? null : simulatedWinRate(challenge.id, challenge.version, date),
    ...describe(content, puzzle, balance),
  };
}

/** The other fair-day candidates for a date, so staff can swap to one. */
export function summitDayCandidate(
  date: string,
  attempt: number,
  challengeId = 'summit',
  content: ContentRegistry = summitContent,
): SummitDayPreview {
  if (!Number.isInteger(attempt) || attempt < 0 || attempt >= MAX_FAIR_DAY_ATTEMPTS) {
    throw new Error(`attempt must be 0-${MAX_FAIR_DAY_ATTEMPTS - 1}`);
  }
  const challenge = resolveChallengeVersion(content, challengeId, date);
  const generated = summitAttempt(
    content,
    challenge,
    dailySeed(challengeId, date, 'medium'),
    attempt,
  );
  const pinned = dailyAttempt(challenge.id, challenge.version, date);
  return {
    date,
    challengeId: challenge.id,
    contentVersion: challenge.version,
    attempt,
    pinned: pinned === attempt,
    encoded: encodeSummit(generated.puzzle),
    winRate: pinned === attempt ? simulatedWinRate(challenge.id, challenge.version, date) : null,
    ...describe(content, generated.puzzle, generated.balance),
  };
}

export type SummitOverrideCheck =
  | { ok: true; encoded: string; preview: Omit<SummitDayPreview, 'attempt' | 'pinned'> }
  | { ok: false; code: 'bad_puzzle' | 'wrong_version' | 'unbalanced'; error: string };

/**
 * Staff override gate: the puzzle must decode strictly against frozen
 * content, be for the challenge version live that date (pinned versions are
 * never mixed), and pass every static fair-day check.
 */
export function validateSummitOverride(
  gameId: string,
  date: string,
  encoded: string,
  content: ContentRegistry = summitContent,
): SummitOverrideCheck {
  let puzzle: SummitPuzzle;
  try {
    puzzle = decodeSummit(content, encoded.trim(), gameId);
  } catch (error) {
    return { ok: false, code: 'bad_puzzle', error: (error as Error).message };
  }
  const challenge = resolveChallengeVersion(content, gameId, date);
  if (puzzle.contentVersion !== challenge.version) {
    return {
      ok: false,
      code: 'wrong_version',
      error: `${date} uses ${challenge.id}@${challenge.version}, not @${puzzle.contentVersion}`,
    };
  }
  const context = puzzleContext(content, puzzle);
  const balance = checkBalance(
    context.team,
    context.trainer,
    getRuleset(challenge.ruleset).generation,
  );
  if (!balance.passed) {
    const failed = balance.checks.filter((c) => !c.passed).map((c) => c.id);
    return { ok: false, code: 'unbalanced', error: `Fails fair-day checks: ${failed.join(', ')}` };
  }
  return {
    ok: true,
    encoded: encodeSummit(puzzle),
    preview: {
      date,
      challengeId: challenge.id,
      contentVersion: challenge.version,
      encoded: encodeSummit(puzzle),
      winRate: null,
      ...describe(content, puzzle, balance),
    },
  };
}
