import { summitGameModule } from '@encore/game-summit';
import { expect, it, vi } from 'vitest';
import { loadGameModule } from './registry.js';

const loader = vi.hoisted(() => vi.fn());
vi.mock('@encore/game-summit/lazy', () => ({ loadSummitModule: loader }));

it('retries a failed Summit content load and deduplicates successful module requests', async () => {
  expect(loader).not.toHaveBeenCalled();
  loader.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(summitGameModule);
  await expect(loadGameModule('summit')).rejects.toThrow('offline');
  const [first, second] = await Promise.all([loadGameModule('summit'), loadGameModule('summit')]);
  expect(first).toBe(summitGameModule);
  expect(second).toBe(first);
  expect(await loadGameModule('summit')).toBe(first);
  expect(loader).toHaveBeenCalledTimes(2);
});
