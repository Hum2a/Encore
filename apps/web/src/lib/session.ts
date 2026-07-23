import { sessionResponseSchema, type SessionResponse } from '@encore/shared';

/**
 * API base URL.
 * - Dev: Vite → `wrangler dev` on :8787 (override with VITE_API_URL)
 * - Production builds: same-origin `''` so fetches hit `/v1/...` on the unified Worker
 */
/**
 * API base.
 * - Production: same-origin ''
 * - Dev with Vite proxy: '' so /v1 and /api/auth hit the proxy → :8787
 * - Override: VITE_API_URL=http://localhost:8787 for direct API calls
 */
const raw = import.meta.env.VITE_API_URL;
const apiUrl = (
  import.meta.env.PROD
    ? (raw ?? '')
    : (raw ?? '')
)
  .toString()
  .replace(/\/$/, '');

export async function ensureSession(): Promise<SessionResponse> {
  const res = await fetch(`${apiUrl}/v1/session`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Session bootstrap failed: ${res.status}`);
  return sessionResponseSchema.parse(await res.json());
}

export { apiUrl };
