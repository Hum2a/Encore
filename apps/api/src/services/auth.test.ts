import { describe, expect, it, vi } from 'vitest';
import { ClaimConflictError, claimSession } from './auth.js';

describe('claimSession', () => {
  it('rejects when session already claimed by another user', async () => {
    const q = vi.fn(async (sql: string) => {
      if (sql.includes('SELECT user_id')) {
        return { rows: [{ user_id: 'other-user' }] };
      }
      return { rows: [] };
    });
    const pool = {
      connect: async () => ({
        query: async (text: string, params?: unknown[]) => {
          if (text === 'BEGIN' || text === 'COMMIT' || text === 'ROLLBACK') return { rows: [] };
          if (text.startsWith('SET LOCAL') || text.includes('set_config')) return { rows: [] };
          void params;
          return q(text);
        },
        release: () => undefined,
      }),
    };

    await expect(
      claimSession(pool as never, '11111111-1111-1111-1111-111111111111', 'user-a'),
    ).rejects.toBeInstanceOf(ClaimConflictError);
  });
});
