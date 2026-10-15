import { prefetchSummitEngine } from './engine.js';

/** Warm the battle worker after the hub paints (P09). Hover/focus prefetch still applies. */
export function prefetchSummitEngineWhenIdle(): void {
  const run = () => prefetchSummitEngine();
  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(run, { timeout: 3000 });
  } else {
    setTimeout(run, 500);
  }
}
