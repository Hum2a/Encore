import { BattleRuntime } from './runtime.js';
import { BattleError } from './errors.js';
import type { WorkerRequest, WorkerResponse } from './rpc.js';
/** One handler owns one runtime. Kept separate from the worker entry for transport tests. */
export function createWorkerHandler(): (input: WorkerRequest) => WorkerResponse {
  let runtime: BattleRuntime | undefined;
  return (input) => {
    try {
      if (!input || input.v !== 1)
        throw new BattleError('version_mismatch', 'Unsupported RPC version');
      if (!Number.isSafeInteger(input.id) || input.id < 0)
        throw new BattleError('engine_crash', 'Invalid RPC id');
      let result = null;
      if (input.type === 'init') {
        const next = new BattleRuntime(input.setup);
        runtime?.destroy();
        runtime = next;
        result = runtime.initial();
      } else if (input.type === 'report') {
        const scratch = new BattleRuntime({ ...input.setup, forecast: false });
        try {
          result = scratch.report(input.actions);
        } finally {
          scratch.destroy();
        }
      } else if (input.type === 'dispose') {
        runtime?.destroy();
        runtime = undefined;
      } else {
        if (!runtime) throw new BattleError('engine_crash', 'Initialize the worker first');
        if (input.type === 'choose') result = runtime.choose(input.action);
        else if (input.type === 'replay')
          result = runtime.replay(input.actions, input.expectedHashes);
        else throw new BattleError('engine_crash', 'Unknown RPC method');
      }
      return { id: input.id, v: 1, ok: true, result };
    } catch (error) {
      return {
        id: input?.id ?? -1,
        v: 1,
        ok: false,
        error: {
          code: error instanceof BattleError ? error.code : 'engine_crash',
          message: error instanceof Error ? error.message : 'Engine failed',
        },
      };
    }
  };
}
