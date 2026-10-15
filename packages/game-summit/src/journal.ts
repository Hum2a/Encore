import type { Action } from '@encore/battle-engine';
import { encodeSummit } from './encode.js';
import { isBattleAction } from './records.js';
import { MAX_JOURNAL_ACTIONS, type SummitOutcome, type SummitPlayState } from './types.js';

/**
 * Compact, append-only record of an attempt: the encoded puzzle, the locked
 * lead and the player's actions with the worker's log hashes. Snapshots are
 * not stored; restoring re-simulates the actions in the worker and checks
 * every hash (`replay_rejected` voids the attempt).
 */
export interface SummitJournal {
  readonly v: 1;
  readonly puzzle: string;
  readonly lead: number;
  readonly started: boolean;
  readonly actions: readonly Action[];
  readonly hashes: readonly number[];
  readonly outcome: SummitOutcome | null;
  readonly forfeited: boolean;
  /** Draft days: offer indices kept, in team order. */
  readonly draft?: readonly number[];
  /** The coach was used (-25 score). */
  readonly coached?: true;
  readonly voidReason?: string;
  /** Gauntlets: battles already won, in order (`lead`/`actions` are the current one). */
  readonly cleared?: ReadonlyArray<{
    readonly lead: number;
    readonly actions: readonly Action[];
    readonly hashes: readonly number[];
  }>;
}

export function toJournal(state: SummitPlayState): SummitJournal {
  const journal: SummitJournal = {
    v: 1,
    puzzle: encodeSummit(state.puzzle),
    lead: state.lead,
    started: state.phase !== 'lead',
    actions: state.turns.map((t) => t.action),
    hashes: state.turns.map((t) => t.logHash),
    outcome: state.outcome,
    forfeited: state.forfeited,
  };
  const drafted = {
    ...journal,
    ...(state.drafted ? { draft: [...state.drafted] } : {}),
    ...(state.coached ? { coached: true as const } : {}),
    ...(state.cleared?.length
      ? {
          cleared: state.cleared.map((battle) => ({
            lead: battle.lead,
            actions: battle.turns.map((t) => t.action),
            hashes: battle.turns.map((t) => t.logHash),
          })),
        }
      : {}),
  };
  return state.voidReason ? { ...drafted, voidReason: state.voidReason } : drafted;
}

export type JournalCheck = { ok: true; journal: SummitJournal } | { ok: false; error: string };

const OUTCOMES = new Set(['won', 'lost', 'draw', 'void']);

/** Shape and bounds check for untrusted journals (client saves, sync, the API). */
export function validateJournalShape(value: unknown): JournalCheck {
  const fail = (error: string): JournalCheck => ({ ok: false, error });
  if (!value || typeof value !== 'object') return fail('journal is not an object');
  const j = value as Record<string, unknown>;
  const allowed = new Set([
    'v',
    'puzzle',
    'lead',
    'started',
    'actions',
    'hashes',
    'outcome',
    'forfeited',
    'voidReason',
    'draft',
    'coached',
    'cleared',
  ]);
  const extra = Object.keys(j).find((key) => !allowed.has(key));
  if (extra) return fail(`unexpected field "${extra}"`);
  if (j.v !== 1) return fail('unsupported journal version');
  if (typeof j.puzzle !== 'string' || !j.puzzle.startsWith('S') || j.puzzle.length > 512) {
    return fail('bad puzzle');
  }
  if (typeof j.lead !== 'number' || !Number.isInteger(j.lead) || j.lead < 0 || j.lead > 5) {
    return fail('bad lead');
  }
  if (typeof j.started !== 'boolean') return fail('bad started flag');
  if (!Array.isArray(j.actions) || !Array.isArray(j.hashes)) return fail('missing actions');
  if (j.actions.length > MAX_JOURNAL_ACTIONS)
    return fail(`more than ${MAX_JOURNAL_ACTIONS} actions`);
  if (j.actions.length !== j.hashes.length) return fail('actions and hashes differ in length');
  if (!j.actions.every(isBattleAction)) return fail('bad action');
  if (!j.hashes.every((h) => typeof h === 'number' && Number.isSafeInteger(h) && h >= 0)) {
    return fail('bad hash');
  }
  if (!j.started && j.actions.length > 0) return fail('actions before the battle started');
  if (j.outcome !== null && !OUTCOMES.has(j.outcome as string)) return fail('bad outcome');
  if (typeof j.forfeited !== 'boolean') return fail('bad forfeited flag');
  if (j.forfeited && j.outcome !== 'lost') return fail('a forfeit must be a loss');
  if (j.voidReason !== undefined && (typeof j.voidReason !== 'string' || j.outcome !== 'void')) {
    return fail('bad void reason');
  }
  if (
    j.draft !== undefined &&
    (!Array.isArray(j.draft) ||
      j.draft.length < 1 ||
      j.draft.length > 6 ||
      !j.draft.every((i) => Number.isInteger(i) && i >= 0 && i < 12) ||
      new Set(j.draft).size !== j.draft.length)
  ) {
    return fail('bad draft');
  }
  if (j.coached !== undefined && j.coached !== true) return fail('bad coached flag');
  if (j.cleared !== undefined) {
    if (!Array.isArray(j.cleared) || j.cleared.length < 1 || j.cleared.length > 6) {
      return fail('bad cleared battles');
    }
    for (const battle of j.cleared as unknown[]) {
      const b = (battle ?? {}) as Record<string, unknown>;
      const keys = Object.keys(b);
      if (keys.some((k) => !['lead', 'actions', 'hashes'].includes(k))) {
        return fail('bad cleared battle');
      }
      if (typeof b.lead !== 'number' || !Number.isInteger(b.lead) || b.lead < 0 || b.lead > 5) {
        return fail('bad cleared lead');
      }
      if (
        !Array.isArray(b.actions) ||
        !Array.isArray(b.hashes) ||
        b.actions.length < 1 ||
        b.actions.length > MAX_JOURNAL_ACTIONS ||
        b.actions.length !== b.hashes.length ||
        !b.actions.every(isBattleAction) ||
        !b.hashes.every((h) => typeof h === 'number' && Number.isSafeInteger(h) && h >= 0)
      ) {
        return fail('bad cleared actions');
      }
    }
    if (!j.started) return fail('cleared battles before the gauntlet started');
  }
  return { ok: true, journal: value as SummitJournal };
}

const sameAction = (a: Action, b: Action) =>
  a.type === b.type && (a as { idx?: number }).idx === (b as { idx?: number }).idx;

type JournalBattle = NonNullable<SummitJournal['cleared']>[number];
const sameBattle = (a: JournalBattle, b: JournalBattle) =>
  a.lead === b.lead &&
  a.actions.length === b.actions.length &&
  a.actions.every((x, i) => sameAction(x, b.actions[i]!) && a.hashes[i] === b.hashes[i]);

/**
 * True when `a` is a prefix of `b`: same puzzle, and either `a` has not
 * started (the lead is still open) or both share the lead and `a`'s actions
 * and hashes begin `b`'s. A finished journal is only a prefix of itself.
 */
export function isPrefix(a: SummitJournal, b: SummitJournal): boolean {
  if (a.puzzle !== b.puzzle) return false;
  // Gauntlets: a's won battles must open b's, and a battle a is still in
  // may have been won since (b has moved on).
  const ac = a.cleared ?? [];
  const bc = b.cleared ?? [];
  if (ac.length > bc.length) return false;
  for (let i = 0; i < ac.length; i++) {
    if (!sameBattle(ac[i]!, bc[i]!)) return false;
  }
  if (ac.length < bc.length) {
    const next = bc[ac.length]!;
    return (
      a.outcome === null &&
      (!a.started ||
        (a.lead === next.lead &&
          a.actions.length <= next.actions.length &&
          a.actions.every(
            (x, i) => sameAction(x, next.actions[i]!) && a.hashes[i] === next.hashes[i],
          )))
    );
  }
  if (!a.started) return a.outcome === null || (a.outcome === b.outcome && !b.started);
  if (!b.started || a.lead !== b.lead || a.actions.length > b.actions.length) return false;
  if ((a.draft ?? []).join(',') !== (b.draft ?? []).join(',')) return false;
  if (Boolean(a.coached) !== Boolean(b.coached)) return false;
  for (let i = 0; i < a.actions.length; i++) {
    if (!sameAction(a.actions[i]!, b.actions[i]!) || a.hashes[i] !== b.hashes[i]) return false;
  }
  if (a.outcome !== null) {
    return (
      a.outcome === b.outcome &&
      a.forfeited === b.forfeited &&
      a.actions.length === b.actions.length
    );
  }
  return true;
}

export type MergeReason =
  'only-local' | 'only-server' | 'identical' | 'completed' | 'extension' | 'divergent';

export interface MergeResult {
  journal: SummitJournal;
  source: 'local' | 'server';
  /** The local copy is discarded and the player should see a notice. */
  voidLocal: boolean;
  reason: MergeReason;
}

/**
 * Section 11 merge rule: completed beats in-progress, a prefix extension
 * beats its prefix, and divergent journals keep the server copy and void
 * the local one.
 */
export function mergeJournals(
  local: SummitJournal | null,
  server: SummitJournal | null,
): MergeResult | null {
  if (!local && !server) return null;
  if (!server) return { journal: local!, source: 'local', voidLocal: false, reason: 'only-local' };
  if (!local) return { journal: server, source: 'server', voidLocal: false, reason: 'only-server' };
  const localPrefix = isPrefix(local, server);
  const serverPrefix = isPrefix(server, local);
  if (localPrefix && serverPrefix) {
    return { journal: server, source: 'server', voidLocal: false, reason: 'identical' };
  }
  if (!localPrefix && !serverPrefix) {
    return { journal: server, source: 'server', voidLocal: true, reason: 'divergent' };
  }
  // One extends the other. An unfinished journal is a prefix of a finished one
  // with the same actions, so "completed beats in-progress" falls out here.
  const [winner, source] = localPrefix ? [server, 'server' as const] : [local, 'local' as const];
  return {
    journal: winner,
    source,
    voidLocal: false,
    reason: winner.outcome !== null ? 'completed' : 'extension',
  };
}
