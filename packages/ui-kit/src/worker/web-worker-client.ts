export interface GenerateWorkerRequest {
  readonly type: 'generate';
  readonly id: string;
  readonly seed: string;
  readonly difficulty: string;
  readonly mode?: string;
  readonly date?: string;
  readonly gameId?: string;
}

export interface GenerateWorkerResponse {
  readonly type: 'generated';
  readonly id: string;
  readonly puzzle: unknown;
  readonly solution: unknown;
}

export interface GenerateWorkerError {
  readonly type: 'error';
  readonly id: string;
  readonly message: string;
}

export interface GenerateParams {
  readonly seed: string;
  readonly difficulty: string;
  readonly mode?: string;
  readonly date?: string;
  readonly gameId?: string;
}

/**
 * Thin client for running puzzle generation in a Web Worker.
 */
export class WebWorkerClient {
  private readonly worker: Worker;
  private readonly pending = new Map<
    string,
    { resolve: (v: GenerateWorkerResponse) => void; reject: (e: Error) => void }
  >();

  constructor(worker: Worker) {
    this.worker = worker;
    this.worker.onmessage = (event: MessageEvent<GenerateWorkerResponse | GenerateWorkerError>) => {
      const msg = event.data;
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      this.pending.delete(msg.id);
      if (msg.type === 'error') entry.reject(new Error(msg.message));
      else entry.resolve(msg);
    };
    this.worker.onerror = (err) => {
      for (const [, entry] of this.pending) entry.reject(new Error(err.message));
      this.pending.clear();
    };
  }

  generate(params: GenerateParams): Promise<{ puzzle: unknown; solution: unknown }> {
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      this.pending.set(id, {
        resolve: (msg) => resolve({ puzzle: msg.puzzle, solution: msg.solution }),
        reject,
      });
      const req: GenerateWorkerRequest = { type: 'generate', id, ...params };
      this.worker.postMessage(req);
    });
  }

  terminate(): void {
    this.worker.terminate();
    this.pending.clear();
  }
}
