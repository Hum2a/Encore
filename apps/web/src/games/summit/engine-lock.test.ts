import { describe, expect, it } from 'vitest';
import {
  BATTLE_LOCK_CHANNEL,
  holdBattleLock,
  requestBattleLockTakeover,
  type LockManagerLike,
  type LockState,
} from './battle-lock.js';

/** Minimal Web Locks manager for tests (matches use-battle.test.tsx). */
function lockManager() {
  const held = new Set<string>();
  const queues = new Map<string, Array<() => void>>();
  const run = async (name: string, callback: (lock: unknown) => Promise<void> | void) => {
    held.add(name);
    try {
      await callback({ name });
    } finally {
      held.delete(name);
      queues.get(name)?.shift()?.();
    }
  };
  const manager: LockManagerLike = {
    request: async (name, opts, callback) => {
      if (!held.has(name)) return run(name, callback);
      if (opts.ifAvailable) return callback(null);
      await new Promise<void>((resolve, reject) => {
        const go = () => resolve();
        queues.set(name, [...(queues.get(name) ?? []), go]);
        opts.signal?.addEventListener('abort', () => {
          queues.set(
            name,
            (queues.get(name) ?? []).filter((waiter) => waiter !== go),
          );
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        });
      });
      return run(name, callback);
    },
  };
  return manager;
}

describe('battle lock takeover (S05)', () => {
  it('releases the held lock when another tab requests takeover', async () => {
    if (typeof BroadcastChannel === 'undefined') return;

    const manager = lockManager();
    const statesA: LockState[] = [];
    const statesB: LockState[] = [];
    const releaseA = holdBattleLock('encore:summit:test', (s) => statesA.push(s), manager);
    await Promise.resolve();
    expect(statesA).toContain('held');

    const releaseB = holdBattleLock('encore:summit:test', (s) => statesB.push(s), manager);
    await Promise.resolve();
    expect(statesB).toContain('taken');

    const channel = new BroadcastChannel(BATTLE_LOCK_CHANNEL);
    channel.postMessage({ type: 'takeover', key: 'encore:summit:test', from: 'other-tab' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    channel.close();

    expect(statesB).toContain('held');
    releaseA();
    releaseB();
  });

  it('posts a takeover message on the battle lock channel', async () => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(BATTLE_LOCK_CHANNEL);
    const seen = await new Promise<unknown>((resolve) => {
      channel.onmessage = (event) => resolve(event.data);
      requestBattleLockTakeover('encore:summit:ping');
    });
    expect(seen).toMatchObject({ type: 'takeover', key: 'encore:summit:ping' });
    channel.close();
  });

  it('ignores takeover messages for other keys', async () => {
    if (typeof BroadcastChannel === 'undefined') return;

    const channel = new BroadcastChannel(BATTLE_LOCK_CHANNEL);
    const manager = lockManager();
    const states: LockState[] = [];
    const release = holdBattleLock('encore:summit:mine', (s) => states.push(s), manager);
    await Promise.resolve();
    channel.postMessage({ type: 'takeover', key: 'encore:summit:other', from: 'x' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(states).toEqual(['held']);
    release();
    channel.close();
  });
});
