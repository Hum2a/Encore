import { createWorkerHandler } from './worker-handler.js';
import type { WorkerRequest, WorkerResponse } from './rpc.js';
const handler = createWorkerHandler();
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse): void;
};
scope.onmessage = (event) => scope.postMessage(handler(event.data));
