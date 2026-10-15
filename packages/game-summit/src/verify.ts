import { dailySeed } from '@encore/engine-core';
import { isOfficialDay } from './registry/schedule.js';
import { battlePuzzle, draftProblem } from './draft.js';
import { gauntletShape } from './gauntlet.js';
import { decodeSummit, encodeSummit, puzzleProblem } from './encode.js';
import { isSummitTier } from './registry/difficulty.js';
import { generateAtTier, puzzleTier, withTier } from './tier.js';
import { validateJournalShape, type SummitJournal } from './journal.js';
import { summitContent, type ContentRegistry } from './registry/content.js';
import { battleScore, boundsCheck, type ScoreBreakdown } from './score.js';

/** Result fields a client sends with a finished play (`battle` on POST /v1/plays). */
export interface BattleSubmission {
  /** A `SummitJournal`; checked by `validateJournalShape`. */
  journal?: unknown;
  outcome: 'won' | 'lost' | 'draw';
  left: number;
  hpPermille: number;
  turns: number;
  redKos: number;
  forfeited: boolean;
  engineVersion: string;
  contentVersion: number;
}

/** A submission the server accepted, with the score it computed itself. */
export interface VerifiedBattle {
  journal: SummitJournal;
  challengeVersion: number;
  engineVersion: string;
  leadSetId: string;
  teamSetIds: string[];
  outcome: 'won' | 'lost' | 'draw';
  forfeited: boolean;
  left: number;
  hpPermille: number;
  turns: number;
  redKos: number;
  score: number;
  scoreV: number;
  breakdown: ScoreBreakdown;
  /** The coach was used (the leaderboard marks it). */
  coached: boolean;
}

export type VerifyResult = { ok: true; battle: VerifiedBattle } | { ok: false; error: string };

export interface VerifyInput {
  /** The Encore game id, which is the challenge id. */
  gameId: string;
  mode: 'daily' | 'practice' | 'archive';
  /** The play's UTC date (daily and archive). */
  date: string | null;
  /** The play's difficulty; the journal's puzzle must be at this tier (default medium). */
  difficulty?: string;
  submission: BattleSubmission;
  /** A staff override for the day (`summit_daily_overrides`); otherwise the day is generated. */
  officialEncoded?: string | null;
  content?: ContentRegistry;
}

/**
 * Server-side check of a finished battle (section 10.1): the journal must be
 * well formed and agree with the submitted result, its puzzle must decode
 * against frozen content (and be the day's official puzzle for daily and
 * archive plays), the result must pass `boundsCheck`, and the score is
 * recomputed here. The client never supplies a score.
 *
 * The battle itself is not re-simulated (no simulator on the server); the
 * stored journal and engine version allow that later (section 12).
 */
export function verifyBattleSubmission(input: VerifyInput): VerifyResult {
  const fail = (error: string): VerifyResult => ({ ok: false, error });
  const content = input.content ?? summitContent;
  const { submission } = input;

  const shape = validateJournalShape(submission.journal);
  if (!shape.ok) return fail(`journal: ${shape.error}`);
  const journal = shape.journal;
  if (!journal.started) return fail('journal: the battle never started');
  if (journal.outcome !== submission.outcome) return fail('outcome does not match the journal');
  if (journal.forfeited !== submission.forfeited) {
    return fail('forfeit does not match the journal');
  }

  let puzzle;
  try {
    puzzle = decodeSummit(content, journal.puzzle, input.gameId);
  } catch (error) {
    return fail(`puzzle: ${(error as Error).message}`);
  }
  const problem = puzzleProblem(content, puzzle);
  if (problem) return fail(`puzzle: ${problem}`);
  const tier = input.difficulty ?? 'medium';
  if (!isSummitTier(tier)) return fail(`unknown difficulty ${tier}`);
  if (puzzleTier(puzzle) !== tier) return fail('puzzle tier does not match the play difficulty');
  if (puzzle.engineVersion !== submission.engineVersion) return fail('engine version mismatch');
  if (puzzle.contentVersion !== submission.contentVersion) return fail('content version mismatch');

  if (input.mode !== 'practice') {
    if (!input.date) return fail('a daily or archive play needs a date');
    const versions = content.list('challenge').filter((c) => c.id === input.gameId);
    if (!isOfficialDay(input.date, versions)) {
      return fail('this challenge has no official battle on that date');
    }
    // A staff override is the medium puzzle; every tier plays the same six.
    const official = encodeSummit(
      input.officialEncoded
        ? withTier(decodeSummit(content, input.officialEncoded, input.gameId), tier)
        : generateAtTier(
            content,
            input.gameId,
            dailySeed(input.gameId, input.date, tier),
            tier,
            input.date,
          ).puzzle,
    );
    if (official !== journal.puzzle) return fail("puzzle is not that day's official puzzle");
  }

  // Draft days: the journal must keep exactly the challenge's pick from the offer.
  const challenge = content.get('challenge', {
    id: puzzle.challengeId,
    version: puzzle.contentVersion,
  });
  const draftPick =
    challenge.teamStrategy.kind === 'draft' ? challenge.teamStrategy.pick : undefined;
  if (draftPick === undefined && journal.draft) return fail('journal: a draft on a non-draft day');
  if (draftPick !== undefined) {
    const problem = journal.draft
      ? draftProblem({ puzzle, draftPick }, journal.draft)
      : 'the journal has no draft';
    if (problem) return fail(`draft: ${problem}`);
  }
  const battle = battlePuzzle({ puzzle, ...(journal.draft ? { drafted: journal.draft } : {}) });
  if (journal.lead >= battle.teamSetIds.length) return fail('journal: lead is outside the team');

  // Gauntlets: won battles are filed in order; only the last battle ends the run.
  const gauntlet = gauntletShape(content, puzzle);
  const cleared = journal.cleared ?? [];
  if (!gauntlet && cleared.length) return fail('journal: cleared battles outside a gauntlet');
  if (gauntlet) {
    if (cleared.length > gauntlet.battles - 1) return fail('journal: too many cleared battles');
    if (submission.outcome === 'won' && cleared.length !== gauntlet.battles - 1) {
      return fail('journal: a gauntlet win must clear every battle');
    }
    if (cleared.some((b) => b.lead >= battle.teamSetIds.length)) {
      return fail('journal: a cleared lead is outside the team');
    }
  }
  const actions = cleared.reduce((sum, b) => sum + b.actions.length, 0) + journal.actions.length;

  const result = {
    outcome: submission.outcome,
    forfeited: submission.forfeited,
    left: submission.left,
    hpPermille: submission.hpPermille,
    turns: submission.turns,
    redKos: submission.redKos,
    journalLength: actions,
    ...(journal.coached ? { coachUsed: true } : {}),
    ...(gauntlet
      ? { gauntlet: { battles: gauntlet.battles, foes: gauntlet.foes, cleared: cleared.length } }
      : {}),
  };
  const bounds = boundsCheck(result);
  if (!bounds.ok) return fail(bounds.errors.join('; '));
  const { score, scoreV, breakdown } = battleScore(result);

  return {
    ok: true,
    battle: {
      journal,
      challengeVersion: puzzle.contentVersion,
      engineVersion: puzzle.engineVersion,
      leadSetId: battle.teamSetIds[journal.lead]!,
      teamSetIds: [...battle.teamSetIds],
      outcome: submission.outcome,
      forfeited: submission.forfeited,
      left: submission.left,
      hpPermille: submission.hpPermille,
      turns: submission.turns,
      redKos: submission.redKos,
      score,
      scoreV,
      breakdown,
      coached: journal.coached === true,
    },
  };
}
