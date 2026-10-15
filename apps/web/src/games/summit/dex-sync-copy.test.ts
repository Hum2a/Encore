import { describe, expect, it } from 'vitest';
import { dexSyncStatusCopy } from './dex-sync-copy.js';

describe('dexSyncStatusCopy', () => {
  it('describes guest and signed-in sync', () => {
    expect(dexSyncStatusCopy(false, null)).toContain('Guest mode');
    expect(dexSyncStatusCopy(true, '2026-11-01T12:00:00.000Z')).toContain('Last synced');
  });
});
