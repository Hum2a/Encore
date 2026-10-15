import type { Action, ShowdownSeed, TurnRecord } from '@encore/battle-engine';
import type { ModifierConfig, RulesetId } from './registry/index.js';

export type { Action, ShowdownSeed, TurnRecord };

/** Puzzle format version (the `S1` prefix of the encoding). */
export const PUZZLE_VERSION = 1;
/** Bumped on any change to generation or the pinned engine (section 4.3). */
export const GENERATOR_VERSION = 1;
/** Hard cap on journal length (worker actions), shared with the API. */
export const MAX_JOURNAL_ACTIONS = 10_000;
/** Showdown turn cap; the worker ends the battle in a tie after this. */
export const TURN_CAP = 500;

/**
 * One Summit day. Everything a battle needs is pinned here or reachable from
 * `challengeId@contentVersion` (which pins pool, trainer and location).
 */
export interface SummitPuzzle {
  readonly version: typeof PUZZLE_VERSION;
  /** Encore game id, e.g. `summit`. */
  readonly challengeId: string;
  /** Challenge version (pins pool, trainer and location versions). */
  readonly contentVersion: number;
  readonly rulesetId: RulesetId;
  readonly modifiers: readonly ModifierConfig[];
  /** e.g. `@pkmn/sim@0.10.11`; the worker refuses other versions. */
  readonly engineVersion: string;
  /** Pool set ids, in team order. */
  readonly teamSetIds: readonly string[];
  /** Slot preselected as the lead (the player may change it before starting). */
  readonly defaultLead: number;
  readonly battleSeed: ShowdownSeed;
  readonly aiSeed: string;
  /**
   * Difficulty tier when not `medium` (absent = medium, so medium puzzles
   * keep their original encoding). Only the trainer's AI changes.
   */
  readonly tier?: 'easy' | 'hard';
}

export interface SummitSolution {
  /** Static fair-day score, 0-100 (see balance.ts). */
  readonly balanceScore: number;
  /** False when no attempt passed every check and the best attempt was accepted. */
  readonly balancePassed: boolean;
}

export type SummitPhase = 'lead' | 'battle' | 'over';

/** A won gauntlet battle: its lead and worker records (append-only). */
export interface ClearedBattle {
  readonly lead: number;
  readonly turns: readonly TurnRecord[];
}
export type SummitOutcome = 'won' | 'lost' | 'draw' | 'void';

export interface SummitPlayState {
  readonly puzzle: SummitPuzzle;
  readonly phase: SummitPhase;
  /** Chosen lead slot; locked once the battle starts. */
  readonly lead: number;
  /** Worker-produced records, append-only. */
  readonly turns: readonly TurnRecord[];
  readonly outcome: SummitOutcome | null;
  readonly forfeited: boolean;
  /** Why the attempt was voided (`replay_rejected`, `version_mismatch`). */
  readonly voidReason: string | null;
  /**
   * A practice attempt (set once, before the battle, by the `practice` move).
   * Only practice attempts can `undo`; official and archive journals stay
   * append-only.
   */
  readonly practice?: boolean;
  /**
   * Draft days: how many of the offered sets the player keeps (set by the
   * module from the challenge). Absent on ordinary days.
   */
  readonly draftPick?: number;
  /** Draft days: offer indices kept, in team order (journaled before the battle). */
  readonly drafted?: readonly number[];
  /** The coach was asked for a lead (-25 score; marked on the leaderboard). */
  readonly coached?: boolean;
  /**
   * Gauntlets (set by the module from the challenge): battles in total and
   * trainer Pokémon across them. Absent for a single battle.
   */
  readonly gauntlet?: { readonly battles: number; readonly foes: number; readonly revive?: number };
  /** Gauntlets: battles already won, in order. `turns` is the current battle. */
  readonly cleared?: readonly ClearedBattle[];
}

export type SummitMove =
  | { readonly type: 'lead'; readonly idx: number }
  | { readonly type: 'draft'; readonly picks: readonly number[] }
  | { readonly type: 'coach' }
  | { readonly type: 'start' }
  | { readonly type: 'turn'; readonly record: TurnRecord }
  | { readonly type: 'forfeit' }
  | { readonly type: 'void'; readonly reason: string }
  /** Mark the attempt as practice (lead phase only, irreversible). */
  | { readonly type: 'practice' }
  /** Practice only: drop the last turn record (the worker re-simulates the rest). */
  | { readonly type: 'undo' };
