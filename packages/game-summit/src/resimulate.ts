/**
 * Server verification (D10, v2): replay a stored journal through the real
 * battle engine and check every log hash and the final result. Pure apart
 * from the injected engine, so the module and the web shell never import the
 * simulator; the API (or the Node ops script) passes `BattleRuntime` in.
 */
import type { Action, BattleSetup, Resolution } from '@encore/battle-engine';
import { playSetup } from './gauntlet.js';
import { validateJournalShape } from './journal.js';
import { summitContent, type ContentRegistry } from './registry/content.js';
import { resultFromState, type BattleResult } from './score.js';
import { createSummitModule } from './summit-module.js';
import type { SummitPlayState } from './types.js';

/** The slice of `BattleRuntime` verification needs. */
export interface VerifyRuntime {
  initial(): Resolution;
  choose(action: Action): Resolution;
  destroy(): void;
}
export type VerifyRuntimeFactory = (setup: BattleSetup) => VerifyRuntime;

export type ResimulateResult =
  { ok: true; result: BattleResult; actions: number } | { ok: false; note: string };

/**
 * Re-simulate every battle in a journal (gauntlets battle by battle, with
 * carry-over rebuilt from the replayed records) and return the result the
 * engine reaches. `ok: false` names the first divergence.
 */
export function resimulateJournal(
  journalValue: unknown,
  gameId: string,
  createRuntime: VerifyRuntimeFactory,
  content: ContentRegistry = summitContent,
): ResimulateResult {
  const shape = validateJournalShape(journalValue);
  if (!shape.ok) return { ok: false, note: `journal: ${shape.error}` };
  const journal = shape.journal;
  if (!journal.started) return { ok: false, note: 'the battle never started' };
  const mod = createSummitModule(gameId, content);
  let state: SummitPlayState;
  try {
    state = mod.init(mod.decode(journal.puzzle));
  } catch (error) {
    return { ok: false, note: `puzzle: ${(error as Error).message}` };
  }
  const apply = (move: Parameters<typeof mod.applyMove>[1], what: string): string | null => {
    const next = mod.applyMove(state, move);
    if (!next.valid) return `${what} rejected (${next.reason ?? 'invalid'})`;
    state = next.state;
    return null;
  };
  if (journal.draft) {
    const problem = apply({ type: 'draft', picks: journal.draft }, 'draft');
    if (problem) return { ok: false, note: problem };
  }

  const battles = [
    ...(journal.cleared ?? []),
    { lead: journal.lead, actions: journal.actions, hashes: journal.hashes },
  ];
  let actions = 0;
  for (const [index, battle] of battles.entries()) {
    const label = battles.length > 1 ? `battle ${index + 1}: ` : '';
    const problem =
      apply({ type: 'lead', idx: battle.lead }, `${label}lead`) ??
      apply({ type: 'start' }, `${label}start`);
    if (problem) return { ok: false, note: problem };
    let runtime: VerifyRuntime | null = null;
    try {
      runtime = createRuntime(playSetup(state, content));
      runtime.initial();
      for (const [i, action] of battle.actions.entries()) {
        const step = runtime.choose(action);
        if (!step.record) return { ok: false, note: `${label}action ${i + 1} produced no record` };
        if (step.record.logHash !== battle.hashes[i]) {
          return { ok: false, note: `${label}action ${i + 1} hash differs` };
        }
        const recorded = apply({ type: 'turn', record: step.record }, `${label}action ${i + 1}`);
        if (recorded) return { ok: false, note: recorded };
        actions++;
      }
    } catch (error) {
      return { ok: false, note: `${label}engine: ${(error as Error).message}` };
    } finally {
      runtime?.destroy();
    }
    const last = index === battles.length - 1;
    if (!last && state.phase !== 'lead') {
      return { ok: false, note: `${label}did not end in a win` };
    }
  }

  if (journal.forfeited) {
    const problem = apply({ type: 'forfeit' }, 'forfeit');
    if (problem) return { ok: false, note: problem };
  }
  if (state.phase !== 'over' || state.outcome !== journal.outcome) {
    return {
      ok: false,
      note: `the engine ends ${state.outcome ?? 'unfinished'}, not ${journal.outcome}`,
    };
  }
  const result = resultFromState(state);
  if (!result) return { ok: false, note: 'no result' };
  return { ok: true, result, actions };
}

/**
 * Compare a re-simulated result with the stored row's bounded fields; null
 * when they agree.
 */
export function storedResultProblem(
  stored: { outcome: string; left: number; hpPermille: number; turns: number; redKos: number },
  result: BattleResult,
): string | null {
  const fields = ['outcome', 'left', 'hpPermille', 'turns', 'redKos'] as const;
  const differs = fields.filter((key) => String(stored[key]) !== String(result[key]));
  return differs.length
    ? `stored ${differs.map((k) => `${k}=${stored[k]}`).join(', ')}; engine ${differs.map((k) => `${k}=${result[k]}`).join(', ')}`
    : null;
}

/** A stored `battle_results` row, as the verifier reads it. */
export interface StoredBattleRow {
  game_id: string;
  journal: unknown;
  outcome: string;
  mons_left: number;
  hp_permille: number;
  turns: number;
  red_kos: number;
}

export type VerifyVerdict = { status: 'ok' | 'mismatch' | 'error'; note: string | null };

/**
 * The verdict for one stored result: `ok` when the engine reproduces every
 * hash and the stored fields, `mismatch` (for moderation) when it does not,
 * `error` when the engine itself failed.
 */
export function verifyStoredBattle(
  row: StoredBattleRow,
  createRuntime: VerifyRuntimeFactory,
  content: ContentRegistry = summitContent,
): VerifyVerdict {
  let check: ResimulateResult;
  try {
    check = resimulateJournal(row.journal, row.game_id, createRuntime, content);
  } catch (error) {
    return { status: 'error', note: (error as Error).message.slice(0, 300) };
  }
  if (!check.ok) {
    return { status: check.note.includes('engine:') ? 'error' : 'mismatch', note: check.note };
  }
  const problem = storedResultProblem(
    {
      outcome: row.outcome,
      left: Number(row.mons_left),
      hpPermille: Number(row.hp_permille),
      turns: Number(row.turns),
      redKos: Number(row.red_kos),
    },
    check.result,
  );
  return problem ? { status: 'mismatch', note: problem } : { status: 'ok', note: null };
}
