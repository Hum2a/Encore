import {
  playResponseSchema,
  type PlayRecord,
  type PlayRequest,
} from '@encore/shared';
import { apiUrl } from './session.js';

export async function submitPlay(body: PlayRequest): Promise<PlayRecord> {
  const res = await fetch(`${apiUrl}/v1/plays`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Play submit failed: ${res.status}`);
  const json = playResponseSchema.parse(await res.json());
  return json.play;
}

export async function startPlay(params: Omit<Extract<PlayRequest, { action: 'start' }>, 'action'>) {
  return submitPlay({ action: 'start', ...params });
}

export async function completePlay(
  params: Omit<Extract<PlayRequest, { action: 'complete' }>, 'action'>,
) {
  return submitPlay({ action: 'complete', ...params });
}
