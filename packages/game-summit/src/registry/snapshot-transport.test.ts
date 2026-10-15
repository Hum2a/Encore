import { describe, expect, it } from 'vitest';
import { summitContent } from './content.js';
import { packTrainerSnapshot, unpackTrainerSnapshot } from './snapshot-transport.js';

describe('trainer snapshot transport', () => {
  const pool = summitContent.get('pool', 'gen9-world-tour@1');
  it('restores byte-identical frozen trainer content for every World Tour trainer', async () => {
    for (const id of ['iris', 'diantha', 'kukui', 'leon', 'nemona']) {
      const trainer = summitContent.get('trainer', `${id}@1`);
      const packed = packTrainerSnapshot(trainer, pool, 'pool.json');
      expect(packed).toHaveProperty('teamPool');
      expect(JSON.stringify(await unpackTrainerSnapshot(packed, async () => pool))).toBe(
        JSON.stringify(trainer),
      );
    }
  });
  it('leaves unmatched or historical payloads unchanged', async () => {
    const trainer = summitContent.get('trainer', 'red@1');
    expect(packTrainerSnapshot(trainer, pool, 'pool.json')).toBe(trainer);
    expect(
      await unpackTrainerSnapshot(trainer, async () => {
        throw new Error('Unexpected load');
      }),
    ).toBe(trainer);
  });
  it('rejects wrong pools and malformed references', async () => {
    const packed = packTrainerSnapshot(summitContent.get('trainer', 'leon@1'), pool, 'pool.json');
    await expect(
      unpackTrainerSnapshot(packed, async () => ({ ...pool, hash: 'wrong' })),
    ).rejects.toThrow('mismatch');
    const unsafe = packTrainerSnapshot(
      summitContent.get('trainer', 'leon@1'),
      pool,
      'https://example.test/pool.json',
    );
    await expect(unpackTrainerSnapshot(unsafe, async () => pool)).rejects.toThrow('Corrupt');
  });
});
