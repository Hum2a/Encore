import type { Action, MoveForecast, Resolution, Snapshot } from '@encore/battle-engine';
import {
  playSetup,
  stageOf,
  createTranslator,
  turnsAfterUndo,
  type ContentRegistry,
  type SummitMove,
  type SummitPlayState,
  type SummitPuzzle,
  type Translator,
} from '@encore/game-summit';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  holdBattleLock,
  recoverEngineFault,
  requestBattleLockTakeover,
  takeBattleClient,
  type BattleClientLike,
  type LockManagerLike,
  type LockState,
} from './engine.js';
import { useMessageQueue, type MessageQueueOptions } from './use-message-queue.js';

/** `cleared`: a gauntlet battle was won and the next one waits for its lead. */
export type BattleStatus = 'idle' | 'loading' | 'ready' | 'error' | 'over' | 'cleared';

export interface BattleFault {
  code: string;
  message: string;
}

export interface UseBattleOptions {
  puzzle: SummitPuzzle;
  playState: SummitPlayState;
  /** Host dispatch; the host persists the play state before we animate. */
  onMove: (move: SummitMove) => boolean | void;
  trainerName: string;
  queue: MessageQueueOptions;
  /** Official daily battles hold a tab lock; practice and archive do not. */
  lockKey?: string | null;
  /** Ask the worker for damage forecasts (the damage-ranges pref). */
  forecast?: boolean;
  /** Content for the battle setup (the sandbox layers its own challenge). */
  content?: ContentRegistry;
  /** Test seams. */
  clientFactory?: () => { client: Promise<BattleClientLike>; started: number };
  locks?: LockManagerLike | null;
  onUnknownProtocol?: (kind: string) => void;
  onEngineLoaded?: (ms: number) => void;
  onError?: (fault: BattleFault) => void;
  /** The saved battle was voided on restore (`replay_rejected` / `version_mismatch`). */
  onVoid?: (code: string) => void;
}

/** Show "Waiting" only when the engine takes longer than this. */
export const WAITING_AFTER_MS = 300;
/** After this many failures in a row, offer "Report a problem". */
export const REPORT_AFTER_FAILURES = 3;

const VOID_CODES = new Set(['replay_rejected', 'version_mismatch']);

function faultOf(error: unknown): BattleFault {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : 'engine_crash';
  return { code, message: error instanceof Error ? error.message : 'The battle engine failed' };
}

/**
 * Owns the battle worker for one play. The worker is the only simulator;
 * this hook turns its records into host moves and its protocol into queued
 * messages, and re-simulates saved journals on restore.
 */
export function useBattle(options: UseBattleOptions) {
  const { puzzle, playState, trainerName } = options;
  const opts = useRef(options);
  opts.current = options;
  const latest = useRef(playState);
  latest.current = playState;

  const queue = useMessageQueue(options.queue);
  const client = useRef<BattleClientLike | null>(null);
  const translator = useRef<Translator | null>(null);
  const [status, setStatus] = useState<BattleStatus>(() =>
    playState.phase === 'over' ? 'over' : playState.phase === 'lead' ? 'idle' : 'loading',
  );
  const [snapshot, setSnapshot] = useState<Snapshot | null>(
    () => playState.turns[playState.turns.length - 1]?.snapshot ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [fault, setFault] = useState<BattleFault | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [lock, setLock] = useState<LockState | 'none'>(options.lockKey ? 'pending' : 'none');
  const [engineMs, setEngineMs] = useState<number | null>(null);
  const [forecast, setForecast] = useState<MoveForecast[] | null>(null);

  const readOnly = lock !== 'none' && lock !== 'held';

  // Gen 1 reads its one Special stat as such (see TranslatorOptions.generation).
  const generation = Number(puzzle.rulesetId.slice(3)) || 3;
  const newTranslator = useCallback(() => {
    translator.current = createTranslator({
      trainerName,
      generation,
      onUnknown: (kind) => opts.current.onUnknownProtocol?.(kind),
    });
    return translator.current;
  }, [trainerName, generation]);

  const fail = useCallback((error: unknown) => {
    const next = faultOf(error);
    if (recoverEngineFault(next.code)) return;
    setFault(next);
    setStatus('error');
    setFailures((n) => n + 1);
    opts.current.onError?.(next);
  }, []);

  /** Get a worker and initialise it for the current lead. */
  const boot = useCallback(async (lead: number): Promise<Resolution> => {
    const factory = opts.current.clientFactory ?? takeBattleClient;
    const { client: pending, started } = factory();
    const worker = await pending;
    client.current = worker;
    // The play's current battle: gauntlets bring their stage, trainer and carry-over.
    const result = await worker.init({
      ...playSetup({ ...latest.current, lead }, opts.current.content),
      forecast: opts.current.forecast ?? false,
    });
    const ms = Math.round(performance.now() - started);
    setEngineMs(ms);
    opts.current.onEngineLoaded?.(ms);
    return result;
  }, []);

  // Restore: re-simulate the saved journal in the worker and check every hash.
  useEffect(() => {
    const state = latest.current;
    let cancelled = false;
    if (state.phase === 'lead') {
      setStatus('idle');
      return;
    }
    if (state.phase === 'over') {
      setStatus('over');
      queue.reset(state.turns[state.turns.length - 1]?.snapshot ?? null);
      return;
    }
    setStatus('loading');
    setFault(null);
    (async () => {
      try {
        const initial = await boot(state.lead);
        if (cancelled) return;
        let result = initial;
        if (state.turns.length) {
          result = await client.current!.replay(
            state.turns.map((t) => t.action),
            state.turns.map((t) => t.logHash),
          );
        }
        if (cancelled) return;
        const words = newTranslator();
        words.prime({ p: result.state.p, r: result.state.r });
        setSnapshot(result.state);
        setForecast(result.forecast ?? null);
        queue.reset(result.state);
        if (!state.turns.length) queue.push(words.translate(initial.protocol), result.state, true);
        setStatus(result.state.outcome === 'playing' ? 'ready' : 'over');
      } catch (error) {
        if (cancelled) return;
        const next = faultOf(error);
        if (VOID_CODES.has(next.code)) {
          // The saved battle no longer matches this engine or was tampered with.
          opts.current.onMove({ type: 'void', reason: next.code });
          opts.current.onVoid?.(next.code);
          setNotice(
            'This battle could not be restored, so it was voided. Your streak is unchanged.',
          );
          setStatus('over');
          return;
        }
        fail(error);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Runs once per (re)load; later play-state changes come from this hook itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  // Dispose the worker on unmount (and before a reload replaces it).
  useEffect(
    () => () => {
      void client.current?.dispose().catch(() => {});
      client.current = null;
    },
    [attempt],
  );

  // One tab per official battle.
  useEffect(() => {
    if (!options.lockKey) {
      setLock('none');
      return;
    }
    setLock('pending');
    return holdBattleLock(options.lockKey, setLock, options.locks);
  }, [options.lockKey, options.locks]);

  // "Waiting" appears only for slow engine work.
  useEffect(() => {
    if (!busy) {
      setWaiting(false);
      return;
    }
    const timer = setTimeout(() => setWaiting(true), WAITING_AFTER_MS);
    return () => clearTimeout(timer);
  }, [busy]);

  const start = useCallback(
    async (lead?: number) => {
      const state = latest.current;
      if (readOnly || state.phase !== 'lead' || busy) return;
      const chosen = lead ?? state.lead;
      if (chosen !== state.lead) opts.current.onMove({ type: 'lead', idx: chosen });
      // The attempt is persisted before the engine starts: it cannot be rerolled.
      opts.current.onMove({ type: 'start' });
      setStatus('loading');
      setBusy(true);
      try {
        // A gauntlet's next battle gets a fresh worker.
        await client.current?.dispose().catch(() => undefined);
        client.current = null;
        const initial = await boot(chosen);
        const words = newTranslator();
        setSnapshot(initial.state);
        setForecast(initial.forecast ?? null);
        queue.reset(null);
        queue.push(words.translate(initial.protocol), initial.state);
        setStatus('ready');
        setFailures(0);
      } catch (error) {
        fail(error);
      } finally {
        setBusy(false);
      }
    },
    [boot, busy, fail, newTranslator, queue, readOnly],
  );

  const choose = useCallback(
    async (action: Action): Promise<boolean> => {
      if (readOnly || busy || status !== 'ready' || !client.current) return false;
      setBusy(true);
      setNotice(null);
      const before = latest.current;
      const lastBattle = !before.gauntlet || stageOf(before) + 1 >= before.gauntlet.battles;
      try {
        const result = await client.current.choose(action);
        if (!result.record) throw new Error('The engine returned no record');
        if (opts.current.onMove({ type: 'turn', record: result.record }) === false) {
          throw Object.assign(new Error('The turn could not be saved'), { code: 'rejected' });
        }
        // Saved first; now animate.
        queue.push(
          (translator.current ?? newTranslator()).translate(result.protocol),
          result.state,
        );
        setSnapshot(result.state);
        setForecast(result.forecast ?? null);
        setFailures(0);
        if (result.state.outcome === 'won' && !lastBattle) setStatus('cleared');
        else if (result.state.outcome !== 'playing') setStatus('over');
        return true;
      } catch (error) {
        const next = faultOf(error);
        if (next.code === 'illegal_choice') {
          setNotice('That move is not available right now.');
          return false;
        }
        fail(error);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [busy, fail, newTranslator, queue, readOnly, status],
  );

  const forfeit = useCallback(() => {
    if (readOnly || latest.current.phase !== 'battle') return;
    opts.current.onMove({ type: 'forfeit' });
    setStatus('over');
  }, [readOnly]);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  /** Practice only, can the last turn (or a give-up) be undone right now? */
  const canUndo =
    !readOnly &&
    !busy &&
    Boolean(playState.practice) &&
    playState.outcome !== 'void' &&
    (playState.forfeited || playState.turns.length > 0);

  /**
   * Practice undo (section 9, #8): save the `undo` move first, then rebuild
   * the battle by re-simulating the journal without its last action in a
   * fresh worker (hash-checked, like a restore).
   */
  const undo = useCallback(async (): Promise<boolean> => {
    const state = latest.current;
    if (readOnly || busy || !state.practice || state.outcome === 'void') return false;
    if (!state.forfeited && state.turns.length === 0) return false;
    const keep = turnsAfterUndo(state);
    if (opts.current.onMove({ type: 'undo' }) === false) return false;
    setBusy(true);
    setFault(null);
    try {
      await client.current?.dispose().catch(() => undefined);
      client.current = null;
      let result = await boot(state.lead);
      if (keep.length) {
        result = await client.current!.replay(
          keep.map((t) => t.action),
          keep.map((t) => t.logHash),
        );
      }
      const words = newTranslator();
      words.prime({ p: result.state.p, r: result.state.r });
      setSnapshot(result.state);
      setForecast(result.forecast ?? null);
      queue.reset(result.state);
      setStatus('ready');
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  }, [boot, busy, fail, newTranslator, queue, readOnly]);

  const takeover = useCallback(() => {
    if (options.lockKey) requestBattleLockTakeover(options.lockKey);
  }, [options.lockKey]);

  return {
    status,
    snapshot,
    queue,
    busy,
    waiting,
    fault,
    notice,
    failures,
    reportProblem: failures >= REPORT_AFTER_FAILURES,
    lock,
    readOnly,
    engineMs,
    forecast,
    start,
    choose,
    forfeit,
    reload,
    canUndo,
    undo,
    takeover,
    puzzle,
  };
}

export type BattleController = ReturnType<typeof useBattle>;
