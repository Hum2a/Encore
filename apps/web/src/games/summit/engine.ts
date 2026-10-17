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

/** Module re-imports tried in this page load before a full reload (SU28). */
let engineModuleRetries = 0;

/**
 * Drop the warm worker so the next battle imports the engine module again
 * (SU28). A full page reload stays available when that import already failed.
 */
export function resetSummitEngineCache(): void {
  warm = null;
}

/**
 * Retry a stale engine chunk by re-importing the module. The first try does
 * not reload the page. A later try uses the one-shot page reload.
 */
export function retrySummitEngineModule(): 'module' | 'page' | 'offline' {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  resetSummitEngineCache();
  engineModuleRetries += 1;
  if (engineModuleRetries === 1) return 'module';
  reloadForStaleChunk();
  return 'page';
}

/**
 * Worker faults that mean the engine chunk is stale. Does not reload the page
 * itself: the retry button re-imports the module first (SU28).
 */
export function recoverEngineFault(code: string): boolean {
  if (code !== 'engine_unavailable') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  resetSummitEngineCache();
  return false;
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

export type { LockManagerLike, LockState } from './battle-lock.js';
export { BATTLE_LOCK_CHANNEL, holdBattleLock, requestBattleLockTakeover } from './battle-lock.js';
