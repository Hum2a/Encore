import { statsResponseSchema, type StatsResponse } from '@encore/shared';
import { apiUrl } from './session.js';

export async function fetchStats(gameId: string): Promise<StatsResponse> {
  const res = await fetch(`${apiUrl}/v1/stats/${encodeURIComponent(gameId)}`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Stats fetch failed: ${res.status}`);
  return statsResponseSchema.parse(await res.json());
}
