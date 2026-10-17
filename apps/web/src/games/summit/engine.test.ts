import { afterEach, describe, expect, it, vi } from 'vitest';

const reloadForStaleChunk = vi.fn(() => true);
vi.mock('../registry.js', () => ({ reloadForStaleChunk }));

const { recoverEngineFault, retrySummitEngineModule } = await import('./engine.js');

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('recoverEngineFault', () => {
  it('clears the warm module without a full reload on the first fault', () => {
    expect(recoverEngineFault('engine_unavailable')).toBe(false);
    expect(reloadForStaleChunk).not.toHaveBeenCalled();
    expect(retrySummitEngineModule()).toBe('module');
    expect(reloadForStaleChunk).not.toHaveBeenCalled();
    expect(retrySummitEngineModule()).toBe('page');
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
