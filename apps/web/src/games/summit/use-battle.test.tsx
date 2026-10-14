import type { Action, BattlerView, Resolution, Snapshot, TurnRecord } from '@encore/battle-engine';
import { summitGameModule, type SummitMove, type SummitPlayState } from '@encore/game-summit';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdBattleLock, type BattleClientLike, type LockManagerLike } from './engine.js';
import { useBattle, type BattleController, type UseBattleOptions } from './use-battle.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { puzzle } = summitGameModule.generate({ seed: 'use-battle-test', difficulty: 'medium' });

function side(prefix: string, fainted: number[] = []): BattlerView[] {
  return Array.from({ length: 6 }, (_, slot) => ({
    slot,
    species: `${prefix}${slot}`,
    name: `${prefix}${slot}`,
    hp: fainted.includes(slot) ? 0 : 300,
    maxhp: 300,
    status: '',
    fainted: fainted.includes(slot),
    item: '',
    ability: '',
    boosts: {},
  }));
}

function snapshot(turn: number, outcome: Snapshot['outcome'] = 'playing'): Snapshot {
  return {
    p: side('Ally'),
    r: side('Foe', outcome === 'won' ? [0, 1, 2, 3, 4, 5] : []),
    pa: 0,
    ra: 0,
    turn,
    outcome,
    needSwitch: false,
    canSwitch: true,
    switches: [1, 2, 3, 4, 5],
    moves: [
      {
        id: 'surf',
        name: 'Surf',
        pp: 24,
        maxpp: 24,
        disabled: false,
        type: 'Water',
        category: 'Special',
        power: 95,
        accuracy: 100,
      },
    ],
  };
}

function resolution(
  turn: number,
  action: Action | null,
  outcome: Snapshot['outcome'] = 'playing',
): Resolution {
  const state = snapshot(turn, outcome);
  return {
    state,
    protocol: action
      ? ['|move|p1a: Ally0|Surf|p2a: Foe0', '|-damage|p2a: Foe0|200/300', `|turn|${turn}`]
      : ['|switch|p1a: Ally0|Ally0, M|300/300', '|switch|p2a: Foe0|Foe0, M|300/300', '|turn|1'],
    record: action ? { action, logHash: turn * 7, snapshot: state, outcome } : null,
  };
}

function fakeClient(overrides: Partial<BattleClientLike> = {}) {
  const client = {
    init: vi.fn(async () => resolution(1, null)),
    choose: vi.fn(async (action: Action) => resolution(2, action)),
    replay: vi.fn(async () => resolution(3, { type: 'move', idx: 0 })),
    dispose: vi.fn(async () => {}),
    ...overrides,
  } satisfies BattleClientLike;
  return client;
}

function battleState(turns: number): SummitPlayState {
  let state = summitGameModule.init(puzzle);
  state = summitGameModule.applyMove(state, { type: 'start' }).state;
  for (let i = 1; i <= turns; i++) {
    const record: TurnRecord = {
      action: { type: 'move', idx: 0 },
      logHash: i * 7,
      snapshot: snapshot(i + 1),
      outcome: 'playing',
    };
    state = summitGameModule.applyMove(state, { type: 'turn', record }).state;
  }
  return state;
}

let root: Root;
let container: HTMLDivElement;
let controller: BattleController;

function Harness(props: UseBattleOptions) {
  controller = useBattle(props);
  return null;
}

async function mount(
  props: Partial<UseBattleOptions> & { playState: SummitPlayState; client: BattleClientLike },
) {
  const { client, ...rest } = props;
  const onMove = vi.fn<(move: SummitMove) => boolean>(() => true);
  const options: UseBattleOptions = {
    puzzle,
    onMove,
    trainerName: 'Red',
    queue: { textSpeed: 'fast', autoAdvance: false },
    clientFactory: () => ({ client: Promise.resolve(client), started: performance.now() }),
    locks: null,
    ...rest,
  };
  await act(async () => {
    root.render(<Harness {...options} />);
  });
  await act(async () => {});
  return {
    onMove,
    rerender: (next: Partial<UseBattleOptions>) =>
      act(async () => root.render(<Harness {...options} {...next} />)),
  };
}

beforeEach(() => {
  container = document.createElement('div');
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

describe('useBattle restore', () => {
  it('re-simulates the saved journal with every hash before showing the board', async () => {
    const client = fakeClient();
    await mount({ playState: battleState(2), client });
    expect(client.init).toHaveBeenCalledTimes(1);
    expect(vi.mocked(client.init).mock.calls[0]![0]).toMatchObject({
      p1: { lead: 0 },
      p2: { name: 'Red' },
    });
    expect(client.replay).toHaveBeenCalledWith(
      [
        { type: 'move', idx: 0 },
        { type: 'move', idx: 0 },
      ],
      [7, 14],
    );
    expect(controller.status).toBe('ready');
    expect(controller.snapshot?.turn).toBe(3);
  });

  it('voids the attempt when the worker rejects the saved journal', async () => {
    const client = fakeClient({
      replay: vi.fn(async () => {
        throw Object.assign(new Error('Log mismatch at action 1'), { code: 'replay_rejected' });
      }),
    });
    const { onMove } = await mount({ playState: battleState(2), client });
    expect(onMove).toHaveBeenCalledWith({ type: 'void', reason: 'replay_rejected' });
    expect(controller.status).toBe('over');
    expect(controller.notice).toMatch(/voided/);
  });

  it('shows an error on a crash, offers a reload, and a report link after three failures', async () => {
    const crash = () => {
      throw Object.assign(new Error('boom'), { code: 'engine_crash' });
    };
    const client = fakeClient({ replay: vi.fn(async () => crash()) });
    const { onMove } = await mount({ playState: battleState(1), client });
    expect(controller.status).toBe('error');
    expect(controller.fault).toEqual({ code: 'engine_crash', message: 'boom' });
    expect(onMove).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) {
      await act(async () => controller.reload());
      await act(async () => {});
    }
    expect(controller.failures).toBe(3);
    expect(controller.reportProblem).toBe(true);
    expect(client.dispose).toHaveBeenCalled();
  });

  it('does not start a worker before the lead is locked or after the battle ended', async () => {
    const client = fakeClient();
    await mount({ playState: summitGameModule.init(puzzle), client });
    expect(controller.status).toBe('idle');
    expect(client.init).not.toHaveBeenCalled();
  });
});

describe('useBattle play', () => {
  it('locks the lead, persists start, then boots the engine', async () => {
    const client = fakeClient();
    const { onMove } = await mount({ playState: summitGameModule.init(puzzle), client });
    await act(async () => controller.start(2));
    expect(onMove.mock.calls.map((c) => c[0])).toEqual([
      { type: 'lead', idx: 2 },
      { type: 'start' },
    ]);
    expect(vi.mocked(client.init).mock.calls[0]![0].p1.lead).toBe(2);
    expect(controller.status).toBe('ready');
    expect(controller.queue.state.log.map((e) => e.text)).toContain('Go, Ally0!');
  });

  it('saves each worker record through onMove before animating it', async () => {
    const client = fakeClient();
    const { onMove } = await mount({ playState: battleState(0), client });
    await act(async () => {
      await controller.choose({ type: 'move', idx: 0 });
    });
    const turn = onMove.mock.calls.find((c) => c[0].type === 'turn')![0];
    expect(turn).toMatchObject({
      type: 'turn',
      record: { action: { type: 'move', idx: 0 }, logHash: 14 },
    });
    expect(controller.queue.state.current?.text).toBe('Ally0 used Surf!');
  });

  it('shows Waiting only after 300 ms of engine work', async () => {
    vi.useFakeTimers();
    let finish!: (r: Resolution) => void;
    const client = fakeClient({
      choose: vi.fn(() => new Promise<Resolution>((resolve) => (finish = resolve))),
    });
    await mount({ playState: battleState(0), client });
    let pending!: Promise<boolean>;
    act(() => {
      pending = controller.choose({ type: 'move', idx: 0 });
    });
    await act(async () => vi.advanceTimersByTime(200));
    expect(controller.waiting).toBe(false);
    await act(async () => vi.advanceTimersByTime(150));
    expect(controller.waiting).toBe(true);
    await act(async () => {
      finish(resolution(2, { type: 'move', idx: 0 }));
      await pending;
    });
    expect(controller.waiting).toBe(false);
  });

  it('forfeits through the reducer without the engine', async () => {
    const client = fakeClient();
    const { onMove } = await mount({ playState: battleState(1), client });
    act(() => controller.forfeit());
    expect(onMove).toHaveBeenLastCalledWith({ type: 'forfeit' });
    expect(controller.status).toBe('over');
  });

  it('disposes the worker on unmount', async () => {
    const client = fakeClient();
    await mount({ playState: battleState(1), client });
    act(() => root.unmount());
    expect(client.dispose).toHaveBeenCalled();
    root = createRoot(container);
  });
});

describe('useBattle tab lock', () => {
  const LOCK_KEY = 'summit:2026-11-01';

  /** A minimal Web Locks manager: exclusive locks, `ifAvailable`, queueing and abort. */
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
      request: vi.fn(async (name, opts, callback) => {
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
      }),
    };
    return manager;
  }

  /** A manager where another tab already holds `name` until `release()`. */
  function heldElsewhere(name: string) {
    const manager = lockManager();
    let release: () => void = () => {};
    void manager.request(name, {}, () => new Promise<void>((resolve) => (release = resolve)));
    return { manager, release: () => release() };
  }

  function locks(granted: boolean): LockManagerLike {
    return granted ? lockManager() : heldElsewhere(LOCK_KEY).manager;
  }

  it('plays when this tab holds the lock', async () => {
    await mount({
      playState: summitGameModule.init(puzzle),
      client: fakeClient(),
      lockKey: LOCK_KEY,
      locks: locks(true),
    });
    expect(controller.lock).toBe('held');
    expect(controller.readOnly).toBe(false);
  });

  it('is read-only when another tab has the battle open', async () => {
    const client = fakeClient();
    const { onMove } = await mount({
      playState: summitGameModule.init(puzzle),
      client,
      lockKey: LOCK_KEY,
      locks: locks(false),
    });
    expect(controller.lock).toBe('taken');
    expect(controller.readOnly).toBe(true);
    await act(async () => controller.start());
    expect(onMove).not.toHaveBeenCalled();
    expect(client.init).not.toHaveBeenCalled();
  });

  it('takes over once the other tab lets go', async () => {
    const other = heldElsewhere(LOCK_KEY);
    await mount({
      playState: summitGameModule.init(puzzle),
      client: fakeClient(),
      lockKey: LOCK_KEY,
      locks: other.manager,
    });
    expect(controller.lock).toBe('taken');
    await act(async () => other.release());
    expect(controller.lock).toBe('held');
    expect(controller.readOnly).toBe(false);
  });

  it('a remount gets the lock back from the previous mount (StrictMode)', async () => {
    const manager = lockManager();
    const states: string[] = [];
    const first = holdBattleLock(LOCK_KEY, (state) => states.push(`a:${state}`), manager);
    await Promise.resolve();
    const second = holdBattleLock(LOCK_KEY, (state) => states.push(`b:${state}`), manager);
    await Promise.resolve();
    first();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(states).toEqual(['a:held', 'b:taken', 'b:held']);
    second();
  });

  it('is read-only when the Locks API is unavailable', async () => {
    await mount({
      playState: summitGameModule.init(puzzle),
      client: fakeClient(),
      lockKey: LOCK_KEY,
      locks: null,
    });
    expect(controller.lock).toBe('unsupported');
    expect(controller.readOnly).toBe(true);
  });

  it('needs no lock for practice', async () => {
    await mount({ playState: summitGameModule.init(puzzle), client: fakeClient(), lockKey: null });
    expect(controller.lock).toBe('none');
    expect(controller.readOnly).toBe(false);
  });
});

describe('useBattle practice undo', () => {
  function practiceState(turns: number): SummitPlayState {
    const base = battleState(turns);
    return { ...base, practice: true };
  }

  it('saves undo first, then re-simulates the journal without the last action', async () => {
    const client = fakeClient();
    const { onMove } = await mount({ playState: practiceState(2), client });
    expect(controller.canUndo).toBe(true);
    await act(async () => {
      expect(await controller.undo()).toBe(true);
    });
    expect(onMove).toHaveBeenLastCalledWith({ type: 'undo' });
    // The last replay is the one-action journal (the first replay was the restore).
    const calls = vi.mocked(client.replay).mock.calls;
    expect(calls.at(-1)).toEqual([[{ type: 'move', idx: 0 }], [7]]);
  });

  it('is never offered or performed for official attempts', async () => {
    const client = fakeClient();
    const { onMove } = await mount({ playState: battleState(2), client });
    expect(controller.canUndo).toBe(false);
    await act(async () => {
      expect(await controller.undo()).toBe(false);
    });
    expect(onMove).not.toHaveBeenCalledWith({ type: 'undo' });
  });
});
