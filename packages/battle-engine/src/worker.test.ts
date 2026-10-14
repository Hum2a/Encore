import { afterEach, describe, expect, it, vi } from 'vitest';
import { BattleClient, type WorkerTransport } from './client.js';
import { createWorkerHandler } from './worker-handler.js';
import { fixtureSetup } from './__fixtures__/setups.js';
import type { WorkerRequest, WorkerResponse } from './rpc.js';
import { ENGINE_VERSION } from './version.js';
class FakeWorker extends EventTarget implements WorkerTransport {
  terminated = false;
  silent = false;
  sent: WorkerRequest[] = [];
  handler = createWorkerHandler();
  postMessage(input: WorkerRequest): void {
    this.sent.push(input);
    if (!this.silent)
      queueMicrotask(() =>
        this.dispatchEvent(
          new MessageEvent<WorkerResponse>('message', { data: this.handler(input) }),
        ),
      );
  }
  terminate(): void {
    this.terminated = true;
  }
}
afterEach(() => vi.useRealTimers());
describe('worker protocol/client lifecycle', () => {
  it('initializes, chooses, replays and disposes via versioned messages', async () => {
    const worker = new FakeWorker();
    const client = new BattleClient(worker);
    const initial = await client.init(fixtureSetup(0));
    expect(initial.record).toBeNull();
    expect(worker.sent[0]).toMatchObject({
      v: 1,
      type: 'init',
      setup: { engineVersion: ENGINE_VERSION },
    });
    const action = { type: 'move', idx: 0 } as const;
    const turn = await client.choose(action);
    const replay = await client.replay([action], [turn.record!.logHash]);
    expect(replay.state).toEqual(turn.state);
    await expect(client.choose({ type: 'move', idx: 99 })).rejects.toMatchObject({
      code: 'illegal_choice',
    });
    await expect(client.replay([action], [0])).rejects.toMatchObject({ code: 'replay_rejected' });
    await client.dispose();
    await client.dispose();
    expect(worker.terminated).toBe(true);
    await expect(client.choose(action)).rejects.toMatchObject({ code: 'engine_crash' });
  });
  it('rejects missing runtime, wrong RPC/engine versions and unknown methods', () => {
    const handler = createWorkerHandler();
    expect(
      handler({ id: 1, v: 1, type: 'choose', action: { type: 'move', idx: 0 } }),
    ).toMatchObject({ ok: false, error: { code: 'engine_crash' } });
    expect(handler({ id: 2, v: 2, type: 'dispose' } as unknown as WorkerRequest)).toMatchObject({
      ok: false,
      error: { code: 'version_mismatch' },
    });
    expect(
      handler({ id: 3, v: 1, type: 'init', setup: { ...fixtureSetup(0), engineVersion: 'wrong' } }),
    ).toMatchObject({ ok: false, error: { code: 'version_mismatch' } });
    expect(handler({ id: 4, v: 1, type: 'wat' } as unknown as WorkerRequest)).toMatchObject({
      ok: false,
      error: { code: 'engine_crash' },
    });
  });
  it('times out at 30s, rejects all outstanding requests and terminates the worker', async () => {
    vi.useFakeTimers();
    const worker = new FakeWorker();
    worker.silent = true;
    const client = new BattleClient(worker);
    const init = client.init(fixtureSetup(0));
    const failure = expect(init).rejects.toMatchObject({ code: 'timeout' });
    await vi.advanceTimersByTimeAsync(29_999);
    expect(worker.terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await failure;
    expect(worker.terminated).toBe(true);
  });
  it('propagates a worker crash and cleans up listeners/pending calls', async () => {
    const worker = new FakeWorker();
    const client = new BattleClient(worker);
    await client.init(fixtureSetup(0));
    worker.silent = true;
    const choose = client.choose({ type: 'move', idx: 0 });
    worker.dispatchEvent(new Event('error'));
    await expect(choose).rejects.toMatchObject({ code: 'engine_crash' });
    expect(worker.terminated).toBe(true);
  });
  it('reports a worker script that never loaded as engine_unavailable', async () => {
    const worker = new FakeWorker();
    worker.silent = true;
    const client = new BattleClient(worker);
    const init = client.init(fixtureSetup(0));
    worker.dispatchEvent(new Event('error'));
    await expect(init).rejects.toMatchObject({ code: 'engine_unavailable' });
    expect(worker.terminated).toBe(true);
  });
  it('keeps engine_crash for a script error with a message before the first reply', async () => {
    const worker = new FakeWorker();
    worker.silent = true;
    const client = new BattleClient(worker);
    const init = client.init(fixtureSetup(0));
    worker.dispatchEvent(Object.assign(new Event('error'), { message: 'boom' }));
    await expect(init).rejects.toMatchObject({ code: 'engine_crash' });
  });
});
