import { afterEach, describe, expect, it, vi } from 'vitest';

const reloadForStaleChunk = vi.fn(() => true);
vi.mock('../registry.js', () => ({ reloadForStaleChunk }));

const { recoverEngineFault } = await import('./engine.js');

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('recoverEngineFault', () => {
  it('reloads once when the engine script never loaded', () => {
    expect(recoverEngineFault('engine_unavailable')).toBe(true);
    expect(reloadForStaleChunk).toHaveBeenCalledTimes(1);
  });

  it('leaves other faults to the Reload battle UI', () => {
    expect(recoverEngineFault('engine_crash')).toBe(false);
    expect(recoverEngineFault('timeout')).toBe(false);
    expect(reloadForStaleChunk).not.toHaveBeenCalled();
  });

  it('does not reload while offline', () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(recoverEngineFault('engine_unavailable')).toBe(false);
    expect(reloadForStaleChunk).not.toHaveBeenCalled();
  });
});
