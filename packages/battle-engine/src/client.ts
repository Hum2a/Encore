import type { BattleReport } from './analysis.js';
import { BattleError } from './errors.js';
import type { WorkerRequest, WorkerResponse } from './rpc.js';
import type { Action, BattleSetup, Resolution } from './types.js';
import { ENGINE_VERSION } from './version.js';
export interface WorkerTransport {
  postMessage(message: WorkerRequest): void;
  addEventListener(type: 'message' | 'error' | 'messageerror', listener: EventListener): void;
  removeEventListener(type: 'message' | 'error' | 'messageerror', listener: EventListener): void;
  terminate(): void;
}
type RequestBody = WorkerRequest extends infer T
  ? T extends WorkerRequest
    ? Omit<T, 'id' | 'v'>
    : never
  : never;
export class BattleClient {
  private id = 0;
  private disposed = false;
  private pending = new Map<
    number,
    {
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  /** Set once the worker has answered anything; before that, an error means it never loaded. */
  private responded = false;
  private readonly onMessage: EventListener = (event) => {
    this.responded = true;
    const reply = (event as MessageEvent<WorkerResponse>).data;
    const pending = this.pending.get(reply.id);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(reply.id);
    if (reply.v !== 1)
      pending.reject(new BattleError('version_mismatch', 'Unsupported worker response'));
    else if (!reply.ok) pending.reject(new BattleError(reply.error.code, reply.error.message));
    else pending.resolve(reply.result);
  };
  private readonly onError: EventListener = (event) => {
    // A script that fails to load fires a bare error event (no message), before any reply.
    const message = (event as { message?: unknown }).message;
    const unavailable = !this.responded && event.type === 'error' && !message;
    this.stop(
      unavailable
        ? new BattleError('engine_unavailable', 'Battle worker script failed to load')
        : new BattleError('engine_crash', 'Battle worker failed'),
    );
  };
  constructor(
    private readonly worker: WorkerTransport,
    private readonly timeoutMs = 30_000,
  ) {
    worker.addEventListener('message', this.onMessage);
    worker.addEventListener('error', this.onError);
    worker.addEventListener('messageerror', this.onError);
  }
  private request(body: RequestBody): Promise<unknown> {
    if (this.disposed) return Promise.reject(new BattleError('engine_crash', 'Worker is disposed'));
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => this.stop(new BattleError('timeout', 'Battle worker timed out')),
        this.timeoutMs,
      );
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.worker.postMessage({ ...body, id, v: 1 } as WorkerRequest);
      } catch {
        this.stop(new BattleError('engine_crash', 'Could not send worker request'));
      }
    });
  }
  async init(setup: BattleSetup): Promise<Resolution> {
    return (await this.request({
      type: 'init',
      setup: { ...setup, engineVersion: setup.engineVersion ?? ENGINE_VERSION },
    })) as Resolution;
  }
  async choose(action: Action): Promise<Resolution> {
    return (await this.request({ type: 'choose', action })) as Resolution;
  }
  async replay(actions: Action[], expectedHashes?: number[]): Promise<Resolution> {
    return (await this.request({
      type: 'replay',
      actions,
      ...(expectedHashes ? { expectedHashes } : {}),
    })) as Resolution;
  }
  /** Battle report for a journal, simulated apart from the current battle. */
  async report(setup: BattleSetup, actions: Action[]): Promise<BattleReport> {
    return (await this.request({
      type: 'report',
      setup: { ...setup, engineVersion: setup.engineVersion ?? ENGINE_VERSION },
      actions,
    })) as BattleReport;
  }
  async dispose(): Promise<void> {
    if (this.disposed) return;
    try {
      await this.request({ type: 'dispose' });
    } finally {
      this.stop(new BattleError('engine_crash', 'Worker was disposed'));
    }
  }
  private stop(error: BattleError): void {
    if (this.disposed) return;
    this.disposed = true;
    this.worker.terminate();
    this.worker.removeEventListener('message', this.onMessage);
    this.worker.removeEventListener('error', this.onError);
    this.worker.removeEventListener('messageerror', this.onError);
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }
}
/** Call only when entering battle play, never while registering a game module. */
export function createBattleClient(): BattleClient {
  return new BattleClient(new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }));
}
