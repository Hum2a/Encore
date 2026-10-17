import type { AnyGameModule } from '@encore/engine-core';
import type { StatsResponse } from '@encore/shared';
import type { VictorySheetProps } from '@encore/ui-kit';
import type { SfxEvent } from '../../lib/game-sfx.js';

export type GameMode = 'daily' | 'practice' | 'archive';

/** A board saved to IndexedDB (and synced for signed-in players). */
export interface PersistedState {
  puzzle: unknown;
  playState: unknown;
  difficulty: string;
  elapsedMs: number;
  date?: string;
  seed?: string;
}

/** What the host knows about the current route when it asks an adapter. */
export interface HostContext {
  gameId: string;
  mode: GameMode;
  /** UTC day for daily and archive plays. */
  date: string | undefined;
  difficulty: string;
  /** `?token=` (catalogue and named practice). */
  practiceToken: string | null;
  searchParams: URLSearchParams;
}

export interface GeneratedPuzzle {
  puzzle: unknown;
  solution: unknown;
  /** Staff override theme note (Glyph) - light player eyebrow when set. */
  note?: string | null;
}

export interface GenerateRequest {
  seed: string;
  difficulty: string;
  mode: GameMode;
  date?: string;
}

/** Inputs for a custom puzzle source (overrides, catalogue entries, practice variants). */
export interface LoadPuzzleInput extends HostContext {
  mod: AnyGameModule;
  /** Practice/generation token the host would use (`token`, `seed` or a new uuid). */
  token: string;
  /** The generate worker, for adapters that start from a generated puzzle. */
  generate: (request: GenerateRequest) => Promise<GeneratedPuzzle>;
}

export interface ShareInput extends HostContext {
  playState: unknown;
  solved: boolean;
  elapsedMs: number;
  hintsUsed: number;
  currentStreak: number;
}

export type ResultProps = Partial<
  Pick<
    VictorySheetProps,
    | 'outcome'
    | 'failureLabel'
    | 'guessesUsed'
    | 'maxGuesses'
    | 'answers'
    | 'narrative'
    | 'candidateSections'
    | 'guessHistogram'
    | 'efficiencyCaption'
  >
>;

/**
 * Per-game behaviour for `GameHost`: restore and validation, the result
 * model, share text, move/hint counters, next navigation and practice routes.
 * Grid games mostly use the defaults; Kinship, Glyph and Summit override.
 *
 * `load` returns hooks that need the game's own (lazy) package; the host
 * merges them in once the game module has loaded, so the main bundle stays
 * small. Hooks a `load` provides are only called after that point.
 */
export interface GameHostAdapter {
  /** Difficulty from the URL (or the default when there is none). */
  defaultDifficulty(fromQuery: string | null): string;
  /** IndexedDB key override; null keeps the host default. */
  storageKey?(ctx: HostContext): string | null;
  /** Keys tried, in order, when the main key has no save. The play moves to the main key. */
  fallbackKeys?(ctx: HostContext): string[];
  /** Whether a save found under a fallback key may be taken over (default: yes). */
  adoptFallback?(saved: PersistedState): boolean;
  /** Shape check before a save is restored. */
  validateSaved(saved: PersistedState): boolean;
  /** Applied to restored and freshly initialised states. */
  prepareState?(
    mod: AnyGameModule,
    state: unknown,
    prefs: { hardMode: boolean; mode: GameMode; drill?: string | null },
  ): unknown;
  /** A custom puzzle source; null falls through to the generate worker. */
  loadPuzzle?(input: LoadPuzzleInput): Promise<GeneratedPuzzle | null>;
  /** Moves and hints for plays and analytics; without it the host counts moves itself. */
  counters?(state: unknown): { moves: number; hints: number };
  /**
   * False while the attempt has not started (Summit's lead pick). The play is
   * recorded when this first turns true.
   */
  playStarted?(state: unknown): boolean;
  /** Extra fields sent with a finished play (Summit's battle payload). */
  completionExtras?(state: unknown): Record<string, unknown> | null;
  /** The board shows its own result UI: no victory sheet or celebration. */
  ownsResult?: boolean;
  /** No visible timer: elapsed time is measured from the wall clock while playing. */
  wallClock?: boolean;
  /** Victory sheet fields beyond time and streaks. `mode` gates practice-only post-mortem. */
  resultProps?(
    state: unknown,
    stats: StatsResponse | null,
    ctx?: Pick<HostContext, 'mode' | 'gameId' | 'date'>,
  ): ResultProps;
  shareText?(input: ShareInput): string | undefined;
  /** A rejected move's reason to show on the board, or null. */
  rejectReason?(reason: string | undefined): string | null;
  /** Sound after a valid, unsolved move. */
  moveSfx?(move: { type?: string }, solved: boolean): SfxEvent | null;
  /** Has a curated catalogue: Next button and catalogue completion. */
  catalogue: boolean;
  /** Next from this practice play goes to a fresh random practice. */
  nextIsRandomPractice?(ctx: HostContext): boolean;
  /** Difficulty change handled by navigation; null lets the host update state. */
  difficultyChange?(next: string, ctx: HostContext): { navigate: string } | 'query' | null;
  /** Keep the daily's start date for the whole attempt (battles cross midnight). */
  pinDailyDate?: boolean;
  /** Whether a pinned daily may move to the new UTC day now. */
  canRollDate?(state: unknown): boolean;
  /** A message when this route must not be played (Summit: today in the archive). */
  blockedReason?(ctx: HostContext, today: string): string | null;
  /** Hooks that need the game package, merged in after the module loads. */
  load?(): Promise<Partial<GameHostAdapter>>;
}
