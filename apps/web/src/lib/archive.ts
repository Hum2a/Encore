import { archiveResponseSchema, type ArchiveResponse } from '@encore/shared';
import { apiUrl } from './session.js';

export async function fetchArchive(gameId: string): Promise<ArchiveResponse> {
  const res = await fetch(`${apiUrl}/v1/archive/${encodeURIComponent(gameId)}`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Archive fetch failed: ${res.status}`);
  return archiveResponseSchema.parse(await res.json());
}
