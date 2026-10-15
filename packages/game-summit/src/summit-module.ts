import type { GameModule, MoveResult } from '@encore/engine-core';
import { decodeSummit, encodeSummit, puzzleProblem } from './encode.js';
import { puzzleContext } from './generate.js';
import { generateAtTier, puzzleTier } from './tier.js';
import { isSummitTier, SUMMIT_TIERS } from './registry/difficulty.js';
import { checkBalance } from './balance.js';
import { summitContent, type ContentRegistry } from './registry/content.js';
import { getRuleset } from './registry/ruleset.js';
import { battlePuzzle, draftProblem } from './draft.js';
import { recordProblem } from './records.js';
import { aliveSlots, gauntletShape, stageOf, type GauntletShape } from './gauntlet.js';
import {
  GENERATOR_VERSION,
  MAX_JOURNAL_ACTIONS,
  type SummitMove,
  type SummitOutcome,
  type SummitPlayState,
  type SummitPuzzle,
  type SummitSolution,
} from './types.js';

export type SummitGameModule = GameModule<
  SummitPuzzle,
  SummitSolution,
  SummitMove,
  SummitPlayState
>;

export function initSummit(
  puzzle: SummitPuzzle,
  draftPick?: number,
  gauntlet?: GauntletShape,
): SummitPlayState {
  return {
    puzzle,
    phase: 'lead',
    lead: draftPick ? 0 : puzzle.defaultLead,
    turns: [],
    outcome: null,
    forfeited: false,
    voidReason: null,
    ...(draftPick ? { draftPick } : {}),
    ...(gauntlet ? { gauntlet: { ...gauntlet }, cleared: [] } : {}),
  };
}

/** How many sets a draft day keeps for a puzzle, or undefined (not a draft). */
export function draftPickFor(content: ContentRegistry, puzzle: SummitPuzzle): number | undefined {
  try {
    const { challenge } = puzzleContext(content, { ...puzzle, teamSetIds: [] });
    return challenge.teamStrategy.kind === 'draft' ? challenge.teamStrategy.pick : undefined;
  } catch {
    return undefined;
  }
}

const OUTCOMES: Record<'won' | 'lost' | 'tie', SummitOutcome> = {
  won: 'won',
  lost: 'lost',
  tie: 'draw',
};

function result(state: SummitPlayState): MoveResult<SummitPlayState> {
  return {
    state,
    valid: true,
    solved: state.outcome === 'won',
    failed: state.outcome === 'lost' || state.outcome === 'draw',
  };
}

function reject(state: SummitPlayState, reason: string): MoveResult<SummitPlayState> {
  return {
    state,
    valid: false,
    solved: state.outcome === 'won',
    failed: state.outcome === 'lost' || state.outcome === 'draw',
    reason,
  };
}

/**
 * The records left after undoing one turn: the last record goes, and so do
 * records that left a forced switch pending, so the battle is back at a
 * normal move decision (a move and the forced switch after it undo together).
 * A give-up is undone without dropping records.
 */
export function turnsAfterUndo(state: SummitPlayState): SummitPlayState['turns'] {
  if (state.forfeited) return state.turns;
  let turns = state.turns.slice(0, -1);
  while (turns.length > 0 && turns[turns.length - 1]!.snapshot.needSwitch) {
    turns = turns.slice(0, -1);
  }
  return turns;
}

/**
 * Undo (section 9, #8): practice attempts only. Rewinds one turn (see
 * `turnsAfterUndo`); a finished practice battle reopens (a void never does).
 * Official and archive attempts are rejected here, whatever the UI shows.
 */
function undoTurn(state: SummitPlayState): MoveResult<SummitPlayState> {
  if (!state.practice) return reject(state, 'not-practice');
  if (state.outcome === 'void') return reject(state, 'void');
  // Undoing a give-up reopens the battle where it was.
  if (state.forfeited) {
    return result({ ...state, phase: 'battle', outcome: null, forfeited: false });
  }
  if (state.phase === 'lead' || state.turns.length === 0) return reject(state, 'nothing-to-undo');
  return result({
    ...state,
    turns: turnsAfterUndo(state),
    phase: 'battle',
    outcome: null,
    forfeited: false,
  });
}

/**
 * Pure reducer over worker records. Phases: `lead` (pick, then `start`
 * locks it) -> `battle` (append records; forfeit) -> `over`. `void` ends a
 * lead or battle phase with no result. Nothing is ever removed.
 */
export function applySummitMove(
  state: SummitPlayState,
  move: SummitMove,
): MoveResult<SummitPlayState> {
  if (move.type === 'undo') return undoTurn(state);
  if (state.phase === 'over') return reject(state, 'over');
  switch (move.type) {
    case 'practice':
      if (state.phase !== 'lead') return reject(state, 'phase');
      return result({ ...state, practice: true });
    case 'draft': {
      if (state.phase !== 'lead' || stageOf(state) > 0) return reject(state, 'phase');
      const problem = draftProblem(state, move.picks);
      if (problem) return reject(state, `bad-draft: ${problem}`);
      return result({ ...state, drafted: [...move.picks], lead: 0 });
    }
    case 'coach':
      // Asked once, before the (first) battle; it cannot be taken back.
      if (state.phase !== 'lead' || stageOf(state) > 0) return reject(state, 'phase');
      return result({ ...state, coached: true });
    case 'lead':
      if (state.phase !== 'lead') return reject(state, 'phase');
      if (state.draftPick && !state.drafted) return reject(state, 'draft-first');
      if (
        !Number.isInteger(move.idx) ||
        move.idx < 0 ||
        move.idx >= battlePuzzle(state).teamSetIds.length
      ) {
        return reject(state, 'bad-lead');
      }
      // Gauntlets: a Pokémon that fainted in an earlier battle cannot lead.
      if (stageOf(state) > 0 && !aliveSlots(state).includes(move.idx)) {
        return reject(state, 'fainted-lead');
      }
      return result({ ...state, lead: move.idx });
    case 'start':
      if (state.phase !== 'lead') return reject(state, 'phase');
      if (state.draftPick && !state.drafted) return reject(state, 'draft-first');
      return result({ ...state, phase: 'battle' });
    case 'turn': {
      if (state.phase !== 'battle') return reject(state, 'phase');
      if (state.turns.length >= MAX_JOURNAL_ACTIONS) return reject(state, 'journal-full');
      const problem = recordProblem(move.record, state.turns[state.turns.length - 1]);
      if (problem) return reject(state, `bad-record: ${problem}`);
      const record = move.record;
      const over = record.outcome !== 'playing';
      // Gauntlets: a won battle before the last one is filed and the next opens.
      const battles = state.gauntlet?.battles ?? 1;
      if (record.outcome === 'won' && stageOf(state) + 1 < battles) {
        const cleared = [
          ...(state.cleared ?? []),
          { lead: state.lead, turns: [...state.turns, record] },
        ];
        const alive = record.snapshot.p.filter((m) => !m.fainted).map((m) => m.slot);
        // With revives every slot can lead; keep the last battle's survivor first.
        return result({
          ...state,
          cleared,
          turns: [],
          phase: 'lead',
          lead: Math.min(...alive),
          outcome: null,
        });
      }
      return result({
        ...state,
        turns: [...state.turns, record],
        phase: over ? 'over' : 'battle',
        outcome: over ? OUTCOMES[record.outcome as 'won' | 'lost' | 'tie'] : null,
      });
    }
    case 'forfeit':
      if (state.phase !== 'battle') return reject(state, 'phase');
      return result({ ...state, phase: 'over', outcome: 'lost', forfeited: true });
    case 'void':
      if (typeof move.reason !== 'string' || !move.reason) return reject(state, 'bad-void');
      return result({ ...state, phase: 'over', outcome: 'void', voidReason: move.reason });
    default:
      return reject(state, 'unknown-move');
  }
}

/**
 * One challenge = one Encore game id. The challenge version is resolved per
 * date (see `resolveChallengeVersion`); puzzles pin it as `contentVersion`.
 */
export function createSummitModule(
  challengeId: string,
  content: ContentRegistry = summitContent,
): SummitGameModule {
  const versions = content.list('challenge').filter((c) => c.id === challengeId);
  const latest = versions[versions.length - 1];
  if (!latest) throw new Error(`Unknown Summit challenge: ${challengeId}`);
  const valid = (puzzle: SummitPuzzle) => puzzleProblem(content, puzzle) === null;
  const balanceOf = (puzzle: SummitPuzzle) => {
    const { team, trainer, challenge } = puzzleContext(content, puzzle);
    return checkBalance(team, trainer, getRuleset(challenge.ruleset).generation);
  };

  return {
    id: challengeId,
    displayName: challengeId === 'summit' ? 'Summit' : `Summit: ${latest.name}`,
    generatorVersion: GENERATOR_VERSION,
    difficulties: SUMMIT_TIERS,
    generate(opts) {
      if (!isSummitTier(opts.difficulty)) {
        throw new Error(`Unknown Summit difficulty: ${String(opts.difficulty)}`);
      }
      const { puzzle, solution } = generateAtTier(
        content,
        challengeId,
        opts.seed,
        opts.difficulty,
        opts.date,
      );
      return { puzzle, solution };
    },
    // The fair-day invariant replaces solution uniqueness (ADR 0024).
    solve(puzzle, cap = 2) {
      if (cap < 1 || !valid(puzzle)) return [];
      const balance = balanceOf(puzzle);
      return [{ balanceScore: balance.score, balancePassed: balance.passed }];
    },
    isUnique: valid,
    gradeDifficulty(puzzle) {
      // A fairer day is an easier day: 100 - balance score.
      return {
        score: 100 - balanceOf(puzzle).score,
        band: puzzleTier(puzzle),
        trace: { forcedSteps: 0, backtrackDepth: 0, branchingFactor: 0 },
      };
    },
    init: (puzzle) =>
      initSummit(puzzle, draftPickFor(content, puzzle), gauntletShape(content, puzzle)),
    applyMove: applySummitMove,
    isSolved: (state) => state.outcome === 'won',
    isFailed: (state) => state.outcome === 'lost' || state.outcome === 'draw',
    hint: () => null,
    encode: encodeSummit,
    decode: (encoded) => decodeSummit(content, encoded, challengeId),
  };
}

/** The flagship challenge: Red at Mt. Silver. */
export const summitGameModule: SummitGameModule = /* @__PURE__ */ createSummitModule('summit');
