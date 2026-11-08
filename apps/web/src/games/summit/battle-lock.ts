import { storeLockDeviceHint } from './qol-local.js';

export interface LockManagerLike {
  request(
    name: string,
    options: { ifAvailable?: boolean; signal?: AbortSignal },
    callback: (lock: unknown) => Promise<void> | void,
  ): Promise<unknown>;
}

export type LockState = 'pending' | 'held' | 'taken' | 'unsupported';

export const BATTLE_LOCK_CHANNEL = 'encore-summit-battle-lock';

const lockTabId =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `tab-${Math.random().toString(36).slice(2)}`;

/** Ask the tab that holds this battle lock to release it (S05). */
export function requestBattleLockTakeover(key: string): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(BATTLE_LOCK_CHANNEL);
  channel.postMessage({ type: 'takeover', key, from: lockTabId });
  channel.close();
}

/**
 * Hold `navigator.locks` for an official battle (one tab per game and date).
 * Resolves the state through `onState`; returns a release function.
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
  const channel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BATTLE_LOCK_CHANNEL) : null;
  const onTakeover = (event: MessageEvent) => {
    const data = event.data as { type?: string; key?: string; from?: string } | null;
    if (released || data?.type !== 'takeover' || data.key !== key || data.from === lockTabId) {
      return;
    }
    release();
  };
  channel?.addEventListener('message', onTakeover);
  if (channel) channel.onmessage = onTakeover;
  const waiting = new AbortController();
  const hold = async () => {
    if (released) return;
    onState('held');
    try {
      storeLockDeviceHint();
    } catch {
      // Storage can throw in private mode. The lock still holds.
    }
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
      void locks.request(key, { signal: waiting.signal }, hold).catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') failed();
      });
    })
    .catch(failed);
  return () => {
    released = true;
    channel?.removeEventListener('message', onTakeover);
    if (channel) channel.onmessage = null;
    channel?.close();
    waiting.abort();
    release();
  };
}
