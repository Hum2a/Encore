import { apiUrl } from './session.js';

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiUrl}/v1/admin${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    throw new Error(body.error || `Admin API ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const adminApi = {
  me: () => adminFetch<{ ok: true; userId: string; role: string }>('/me'),
  overview: () => adminFetch<Record<string, unknown>>('/overview'),
  users: (qs: string) => adminFetch<{ users: Record<string, unknown>[]; total: number }>(`/users?${qs}`),
  user: (id: string) => adminFetch<Record<string, unknown>>(`/users/${id}`),
  setRole: (id: string, role: string) =>
    adminFetch<{ ok: true; role: string }>(`/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  revokeSessions: (id: string) =>
    adminFetch<{ ok: true }>(`/users/${id}/revoke-sessions`, { method: 'POST' }),
  resendVerification: (id: string) =>
    adminFetch<{ ok: true; status: string }>(`/users/${id}/resend-verification`, {
      method: 'POST',
    }),
  online: (within = 5) =>
    adminFetch<{ sessions: Record<string, unknown>[] }>(`/online?within=${within}`),
  plays: (qs: string) => adminFetch<{ plays: Record<string, unknown>[] }>(`/plays?${qs}`),
  analytics: (days = 14) => adminFetch<Record<string, unknown>>(`/analytics?days=${days}`),
  audit: (qs = 'limit=50') => adminFetch<{ events: Record<string, unknown>[] }>(`/audit?${qs}`),
  pool: () => adminFetch<{ counts: Record<string, unknown>[] }>('/content/pool'),
  daily: (game?: string) =>
    adminFetch<{ entries: Record<string, unknown>[] }>(
      `/content/daily${game ? `?game=${encodeURIComponent(game)}` : ''}`,
    ),
  upsertDaily: (body: Record<string, unknown>) =>
    adminFetch<{ ok: true }>('/content/daily', { method: 'PUT', body: JSON.stringify(body) }),
  wipePool: (game?: string) =>
    adminFetch<{ ok: true }>(`/content/pool${game ? `?game=${encodeURIComponent(game)}` : ''}`, {
      method: 'DELETE',
    }),
  emailEvents: (kind?: string) =>
    adminFetch<{ events: Record<string, unknown>[] }>(
      `/email/events${kind ? `?kind=${encodeURIComponent(kind)}` : ''}`,
    ),
  emailSmoke: (to: string) =>
    adminFetch<{ ok: true; results: Record<string, string> }>('/email/smoke', {
      method: 'POST',
      body: JSON.stringify({ to }),
    }),
  diagnostics: () => adminFetch<Record<string, unknown>>('/devtools/diagnostics'),
  rlsProbe: () =>
    adminFetch<{ ok: true; passed: boolean; checks: Record<string, unknown> }>(
      '/devtools/tests/rls',
      { method: 'POST' },
    ),
  assignableRoles: () => adminFetch<{ assignable: string[] }>('/roles/assignable'),
};
