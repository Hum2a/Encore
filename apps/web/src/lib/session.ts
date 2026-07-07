import { sessionResponseSchema, type SessionResponse } from '@encore/shared';

const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8787';

export async function ensureSession(): Promise<SessionResponse> {
  const res = await fetch(`${apiUrl}/v1/session`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Session bootstrap failed: ${res.status}`);
  return sessionResponseSchema.parse(await res.json());
}

export { apiUrl };
