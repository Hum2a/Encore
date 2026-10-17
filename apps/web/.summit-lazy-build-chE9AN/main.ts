
      import { loadSummitModule } from '@encore/game-summit/lazy';
      globalThis.loadSummit = loadSummitModule;
      globalThis.worker = new Worker(new URL('./generate.worker.ts', import.meta.url), { type: 'module' });
    