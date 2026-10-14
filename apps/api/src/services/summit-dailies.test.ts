import type { Pool } from '@neondatabase/serverless';
import { describe, expect, it } from 'vitest';
import {
  SummitOverrideError,
  clearSummitOverride,
  defaultSummitRange,
  upsertSummitOverride,
} from './summit-dailies.js';

// The guards run before any query, so no database is needed.
const pool = {} as Pool;
const actor = '11111111-1111-4111-8111-111111111111';

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'ok';
  } catch (err) {
    return err instanceof SummitOverrideError ? err.code : 'other';
  }
}

describe('summit daily overrides', () => {
  it('covers today and the next 29 days by default', () => {
    expect(defaultSummitRange('2026-11-20')).toEqual({ from: '2026-11-20', to: '2026-12-19' });
  });

  it('never changes today or a past date (a started battle keeps its puzzle)', async () => {
    const input = { gameId: 'summit', today: '2026-11-10', attempt: 0 };
    expect(await codeOf(upsertSummitOverride(pool, actor, { ...input, date: '2026-11-10' }))).toBe(
      'past_date',
    );
    expect(await codeOf(upsertSummitOverride(pool, actor, { ...input, date: '2026-11-01' }))).toBe(
      'past_date',
    );
    expect(
      await codeOf(clearSummitOverride(pool, actor, 'summit', '2026-11-10', '2026-11-10')),
    ).toBe('past_date');
  });

  it('rejects missing input, bad attempts and bad puzzles before writing', async () => {
    const base = { gameId: 'summit', date: '2026-11-12', today: '2026-11-10' };
    expect(await codeOf(upsertSummitOverride(pool, actor, base))).toBe('bad_request');
    expect(await codeOf(upsertSummitOverride(pool, actor, { ...base, attempt: 99 }))).toBe(
      'bad_request',
    );
    expect(await codeOf(upsertSummitOverride(pool, actor, { ...base, encoded: 'S1|nope' }))).toBe(
      'bad_puzzle',
    );
  });
});
