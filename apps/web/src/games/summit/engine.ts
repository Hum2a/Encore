import type { Action, BattleReport, BattleSetup, Resolution } from '@encore/battle-engine';
import { useEffect, useState } from 'react';
import { reloadForStaleChunk } from '../registry.js';

/** What `useBattle` needs from a battle client (the real one is a Web Worker RPC). */
export interface BattleClientLike {
  init(setup: BattleSetup): Promise<Resolution>;
  choose(action: Action): Promise<Resolution>;
  replay(actions: Action[], expectedHashes?: number[]): Promise<Resolution>;
  /** Battle report for a journal (the real client always has it; test fakes may not). */
  report?(setup: BattleSetup, actions: Action[]): Promise<BattleReport>;
  dispose(): Promise<void>;
}

let warm: { client: Promise<BattleClientLike>; started: number } | null = null;

function create(): Promise<BattleClientLike> {
  // `new Worker` is what fetches the ~2 MB engine chunk; nothing loads it before this.
  return import('@encore/battle-engine')
    .then((engine) => engine.createBattleClient())
    .catch((error: unknown) => {
      // The client module itself 404s after a deploy: reload once for fresh chunks.
      if (/dynamically imported module/i.test(String(error))) reloadForStaleChunk();
      throw error;
    });
}

/**
 * Worker faults that mean the engine chunk is stale (its script never
 * loaded) trigger the one-shot reload used for game boards. Returns true when
 * the page is reloading.
 */
export function recoverEngineFault(code: string): boolean {
  if (code !== 'engine_unavailable') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  return reloadForStaleChunk();
}

/**
 * Start loading the engine early (hub card hover/focus, pre-battle screen).
 * The warm worker is handed to the next battle; calling this again is a no-op.
 */
export function prefetchSummitEngine(): void {
  if (typeof Worker === 'undefined') return;
  warm ??= { client: create(), started: performance.now() };
}

/** Resolves when a prefetched worker module has loaded (null if none started). */
export function summitEngineWarmPromise(): Promise<BattleClientLike> | null {
  return warm?.client ?? null;
}

export type SummitEnginePrefetch = 'idle' | 'loading' | 'ready';

/** Prefetch on mount and report loading vs ready for pre-battle chrome (P08). */
export function useSummitEnginePrefetch(): SummitEnginePrefetch {
  const [state, setState] = useState<SummitEnginePrefetch>(() => {
    if (typeof Worker === 'undefined') return 'idle';
    return warm ? 'loading' : 'idle';
  });
  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    prefetchSummitEngine();
    const pending = summitEngineWarmPromise();
    if (!pending) return;
    setState('loading');
    let cancelled = false;
    void pending.then(
      () => {
        if (!cancelled) setState('ready');
      },
      () => {
        if (!cancelled) setState('idle');
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

/** A worker for a battle: the prefetched one if any, otherwise a new one. */
export function takeBattleClient(): { client: Promise<BattleClientLike>; started: number } {
  const next = warm ?? { client: create(), started: performance.now() };
  warm = null;
  return next;
}

/** Browsers without module workers cannot run the engine (section 16). */
export function supportsBattleEngine(): boolean {
  return typeof Worker !== 'undefined';
}

export interface LockManagerLike {
  request(
    name: string,
    options: { ifAvailable?: boolean; signal?: AbortSignal },
    callback: (lock: unknown) => Promise<void> | void,
  ): Promise<unknown>;
}

export type LockState = 'pending' | 'held' | 'taken' | 'unsupported';

/**
 * Hold `navigator.locks` for an official battle (one tab per game and date).
 * Resolves the state through `onState`; returns a release function.
 *
 * When another holder has the lock the state is `taken` and this tab queues
 * for it, so it becomes `held` as soon as the other tab closes (or, in React
 * StrictMode, as soon as the previous mount releases it).
 */
export function holdBattleLock(
  key: string,
  onState: (state: LockState) => void,
  locks: LockManagerLike | null | undefined = typeof navigator !== 'undefined'
    ? ((navigator as Navigator & { locks?: LockManagerLike }).locks ?? null)
    : null,
): () => void {
  if (!locks) {
    onState('unsupported');
    return () => {};
  }
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let released = false;
  const waiting = new AbortController();
  const hold = async () => {
    if (released) return;
    onState('held');
    await held;
  };
  const failed = () => {
    if (!released) onState('unsupported');
  };
  locks
    .request(key, { ifAvailable: true }, async (lock) => {
      if (released) return;
      if (lock) return hold();
      onState('taken');
      // Queue for the lock; resolves when the other holder lets go.
      void locks.request(key, { signal: waiting.signal }, hold).catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') failed();
      });
    })
    .catch(failed);
  return () => {
    released = true;
    waiting.abort();
    release();
  };
}
