import { apiUrl } from './session.js';
import type {
  SummitDexResponse,
  SummitPoolDraftEntry,
  SummitPoolDraftGapReport,
  SummitPoolDraftSummary,
  SummitSmogonSetsResponse,
} from '@encore/shared';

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
  summitDex: () => adminFetch<SummitDexResponse>('/summit/dex'),
  summitSmogonSets: (format: string, species: string) =>
    adminFetch<SummitSmogonSetsResponse>(
      `/summit/smogon-sets?format=${encodeURIComponent(format)}&species=${encodeURIComponent(species)}`,
    ),
  summitPoolDraftGaps: (source: string) =>
    adminFetch<{ gaps: SummitPoolDraftGapReport }>('/summit/pool-drafts/gaps', {
      method: 'POST',
      body: JSON.stringify({ source }),
    }),
  summitPoolDrafts: () => adminFetch<{ drafts: SummitPoolDraftSummary[] }>('/summit/pool-drafts'),
  summitPoolDraft: (id: string) =>
    adminFetch<{ draft: SummitPoolDraftEntry }>(`/summit/pool-drafts/${id}`),
  saveSummitPoolDraft: (source: string, note: string) =>
    adminFetch<{ draft: SummitPoolDraftEntry }>('/summit/pool-drafts', {
      method: 'POST',
      body: JSON.stringify({ source, note }),
    }),
  submitSummitPoolDraft: (id: string) =>
    adminFetch<{ draft: SummitPoolDraftEntry }>(`/summit/pool-drafts/${id}/submit`, {
      method: 'POST',
    }),
  me: () => adminFetch<{ ok: true; userId: string; role: string }>('/me'),
  overview: () => adminFetch<Record<string, unknown>>('/overview'),
  users: (qs: string) =>
    adminFetch<{ users: Record<string, unknown>[]; total: number }>(`/users?${qs}`),
  user: (id: string) => adminFetch<Record<string, unknown>>(`/users/${id}`),
  setRole: (id: string, role: string) =>
    adminFetch<{ ok: true; role: string }>(`/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  setBeta: (id: string, isBetaTester: boolean) =>
    adminFetch<{ ok: true; isBetaTester: boolean }>(`/users/${id}/beta`, {
      method: 'PATCH',
      body: JSON.stringify({ isBetaTester }),
    }),
  revokeSessions: (id: string) =>
    adminFetch<{ ok: true }>(`/users/${id}/revoke-sessions`, { method: 'POST' }),
  resendVerification: (id: string) =>
    adminFetch<{ ok: true; status: string }>(`/users/${id}/resend-verification`, {
      method: 'POST',
    }),
  giftPremium: (id: string, days?: number | null) =>
    adminFetch<{ ok: true; premium: Record<string, unknown> }>(`/users/${id}/premium/gift`, {
      method: 'POST',
      body: JSON.stringify(days == null ? {} : { days }),
    }),
  revokePremium: (id: string) =>
    adminFetch<{ ok: true; premium: Record<string, unknown> }>(`/users/${id}/premium/revoke`, {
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
  healthCatalog: () =>
    adminFetch<{
      checks: Array<{ id: string; label: string; live: boolean; description: string }>;
    }>('/devtools/health'),
  runHealthChecks: (ids?: string[]) =>
    adminFetch<{
      ok: true;
      ranAt: string;
      results: Array<{
        id: string;
        label: string;
        status: 'pass' | 'warn' | 'fail' | 'skip';
        ms: number;
        detail?: string;
        meta?: Record<string, unknown>;
      }>;
      summary: { pass: number; warn: number; fail: number; skip: number };
    }>('/devtools/health', {
      method: 'POST',
      body: JSON.stringify(ids && ids.length ? { ids } : {}),
    }),
  rlsProbe: () =>
    adminFetch<{ ok: true; passed: boolean; checks: Record<string, unknown> }>(
      '/devtools/tests/rls',
      { method: 'POST' },
    ),
  assignableRoles: () => adminFetch<{ assignable: string[] }>('/roles/assignable'),
  productEvents: (
    opts: { limit?: number; name?: string; staff?: boolean; visitorId?: string } = {},
  ) => {
    const qs = new URLSearchParams();
    if (opts.limit) qs.set('limit', String(opts.limit));
    if (opts.name) qs.set('name', opts.name);
    if (opts.staff) qs.set('staff', '1');
    if (opts.visitorId) qs.set('visitorId', opts.visitorId);
    return adminFetch<{ events: Record<string, unknown>[] }>(`/product/events?${qs}`);
  },
  productAcquisition: (days = 14) =>
    adminFetch<Record<string, unknown>>(`/product/acquisition?days=${days}`),
  productFunnels: (days = 14) =>
    adminFetch<{ days: number; steps: Record<string, unknown>[] }>(`/product/funnels?days=${days}`),
  productGames: (days = 14) =>
    adminFetch<{ byGame: Record<string, unknown>[] }>(`/product/games?days=${days}`),
  productRetention: (days = 30) =>
    adminFetch<{ cohorts: Record<string, unknown>[] }>(`/product/retention?days=${days}`),
  productVisitors: (q = '', limit = 40) =>
    adminFetch<{ visitors: Record<string, unknown>[] }>(
      `/product/visitors?q=${encodeURIComponent(q)}&limit=${limit}`,
    ),
  productVisitor: (id: string) => adminFetch<Record<string, unknown>>(`/product/visitors/${id}`),
  productVisitorExport: (id: string) =>
    adminFetch<Record<string, unknown>>(`/product/visitors/${id}/export`),
  productVisitorDelete: (id: string) =>
    adminFetch<{ ok: true }>(`/product/visitors/${id}`, { method: 'DELETE' }),
  productPlayPath: (playId: string) =>
    adminFetch<Record<string, unknown>>(`/product/plays/${playId}/path`),
  productUserExport: (id: string) =>
    adminFetch<Record<string, unknown>>(`/product/users/${id}/export`),
  productUserDelete: (id: string) =>
    adminFetch<{ ok: true }>(`/product/users/${id}`, { method: 'DELETE' }),
  productRollups: (day?: string) =>
    adminFetch<{ ok: true; day: string }>('/product/rollups', {
      method: 'POST',
      body: JSON.stringify(day ? { day } : {}),
    }),
  productCleanup: (body: { olderThanDays?: number; dryRun?: boolean; orphans?: boolean }) =>
    adminFetch<Record<string, unknown>>('/product/cleanup', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  productDigest: (days = 7) => adminFetch<Record<string, unknown>>(`/product/digest?days=${days}`),
  productTimeseries: (days = 14) =>
    adminFetch<{
      days: {
        day: string;
        events: number;
        visitors: number;
        pageViews: number;
        playStarts: number;
        playCompletes: number;
      }[];
    }>(`/product/timeseries?days=${days}`),
  leaderboardProfile: (userId: string) =>
    adminFetch<Record<string, unknown>>(`/leaderboard/${encodeURIComponent(userId)}`),
  leaderboardHide: (userId: string, hidden: boolean) =>
    adminFetch<{ ok: true; hidden: boolean }>(`/leaderboard/${encodeURIComponent(userId)}/hide`, {
      method: 'POST',
      body: JSON.stringify({ hidden }),
    }),
  leaderboardForceOptOut: (userId: string) =>
    adminFetch<{ ok: true }>(`/leaderboard/${encodeURIComponent(userId)}/opt-out`, {
      method: 'POST',
    }),
  contactList: (qs: string) =>
    adminFetch<{ submissions: Record<string, unknown>[]; total: number }>(`/contact?${qs}`),
  contactGet: (id: string) =>
    adminFetch<{ submission: Record<string, unknown> }>(`/contact/${encodeURIComponent(id)}`),
  contactSetStatus: (id: string, status: string) =>
    adminFetch<{ ok: true; submission: Record<string, unknown> }>(
      `/contact/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
    ),
  contactNotifyEmails: () =>
    adminFetch<{ enquiry: string[]; bug: string[] }>('/contact/notify-emails'),
  contactSetNotifyEmails: (body: { enquiry: string[]; bug: string[] }) =>
    adminFetch<{ ok: true; enquiry: string[]; bug: string[] }>('/contact/notify-emails', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  glyphCalendar: (game: string, difficulty: string, from?: string, to?: string) => {
    const qs = new URLSearchParams({ game, difficulty });
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    return adminFetch<{
      ok: true;
      games: string[];
      gameId: string;
      difficulty: string;
      from: string;
      to: string;
      days: Array<{
        date: string;
        seed: string;
        answers: string[];
        encoded: string;
        override: {
          answers: string[];
          encoded: string;
          note: string | null;
          updatedAt: string;
          updatedBy: string | null;
        } | null;
      }>;
    }>(`/glyph/calendar?${qs}`);
  },
  glyphOverride: (body: {
    gameId: string;
    date: string;
    difficulty: string;
    answers: string[];
    note?: string | null;
    allowValidityOnly?: boolean;
  }) =>
    adminFetch<{ ok: true; encoded: string; answers: string[] }>('/glyph/daily', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  glyphClearOverride: (game: string, date: string, difficulty: string) =>
    adminFetch<{ ok: true }>(
      `/glyph/daily?game=${encodeURIComponent(game)}&date=${encodeURIComponent(date)}&difficulty=${encodeURIComponent(difficulty)}`,
      { method: 'DELETE' },
    ),
  summitCalendar: (game: string, from?: string, to?: string) => {
    const qs = new URLSearchParams({ game });
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    return adminFetch<SummitCalendarResponse>(`/summit/calendar?${qs}`);
  },
  summitOverride: (body: {
    gameId: string;
    date: string;
    attempt?: number;
    encoded?: string;
    note?: string | null;
  }) =>
    adminFetch<{ ok: true; encoded: string }>('/summit/daily', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  summitClearOverride: (game: string, date: string) =>
    adminFetch<{ ok: true }>(
      `/summit/daily?game=${encodeURIComponent(game)}&date=${encodeURIComponent(date)}`,
      { method: 'DELETE' },
    ),
  summitLeaderboard: (game: string, date: string, difficulty = 'medium') =>
    adminFetch<{ ok: true; entries: SummitBattleEntry[] }>(
      `/summit/leaderboard?game=${encodeURIComponent(game)}&date=${encodeURIComponent(date)}&difficulty=${encodeURIComponent(difficulty)}`,
    ),
  hideBattleEntry: (
    game: string,
    date: string,
    userId: string,
    hidden: boolean,
    difficulty = 'medium',
  ) =>
    adminFetch<{ ok: true; hidden: boolean }>(
      `/leaderboard/battle/${encodeURIComponent(game)}/${encodeURIComponent(date)}/${encodeURIComponent(userId)}/hide`,
      { method: 'POST', body: JSON.stringify({ hidden, difficulty }) },
    ),
  summitVerifyIssues: () => adminFetch<{ ok: true; issues: SummitVerifyIssue[] }>('/summit/verify'),
  summitVerifyDay: (date: string) =>
    adminFetch<{
      ok: true;
      checked: number;
      passed: number;
      mismatch: number;
      error: number;
      ms: number;
    }>('/summit/verify', { method: 'POST', body: JSON.stringify({ date }) }),
};

/** One generated (or overriding) Summit daily, as `/admin/summit` shows it. */
export interface SummitDayInfo {
  date: string;
  challengeId: string;
  contentVersion: number;
  encoded: string;
  balanceScore: number;
  balancePassed: boolean;
  failedChecks: string[];
  winRate: number | null;
  trainer: string;
  lead: string;
  team: string[];
}

export interface SummitCalendarDay extends SummitDayInfo {
  attempt: number;
  pinned: boolean;
  editable: boolean;
  override: {
    preview: SummitDayInfo | null;
    note: string | null;
    updatedAt: string;
    updatedBy: string | null;
  } | null;
}

export interface SummitCalendarResponse {
  ok: true;
  gameId: string;
  from: string;
  to: string;
  today: string;
  days: SummitCalendarDay[];
}

export interface SummitBattleEntry {
  userId: string;
  displayName: string;
  score: number;
  turns: number;
  outcome: string;
  hidden: boolean;
  playId: string;
  difficulty?: string;
  /** Server verification verdict (v2), null until checked. */
  verify?: { status: string; note: string | null } | null;
}

/** A ranked battle the server re-simulation did not reproduce (v2). */
export interface SummitVerifyIssue {
  playId: string;
  gameId: string;
  date: string;
  difficulty: string;
  status: 'mismatch' | 'error';
  note: string | null;
  score: number;
  hidden: boolean;
  displayName: string | null;
  userId: string | null;
}
