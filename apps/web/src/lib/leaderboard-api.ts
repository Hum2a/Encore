import {
  leaderboardProfileSchema,
  leaderboardResponseSchema,
  summitBadgesSchema,
  summitDayStatsSchema,
  summitReplaySchema,
  type SummitBadges,
  type SummitDayStats,
  type SummitReplay,
  type Difficulty,
  type LeaderboardBoard,
  type LeaderboardProfile,
  type LeaderboardResponse,
  type LeaderboardScope,
} from '@encore/shared';
import { apiUrl } from './session.js';

async function lbFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Leaderboard API ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export type FriendRow = {
  id: string;
  status: string;
  otherUserId: string;
  displayName: string;
  incoming: boolean;
  createdAt: string;
};

export async function fetchLeaderboard(opts: {
  gameId: string;
  board?: LeaderboardBoard;
  scope?: LeaderboardScope;
  difficulty?: Difficulty;
  date?: string;
  streakMetric?: 'current' | 'max';
  token?: string;
  catalogVersion?: string;
  /** `yyyy-mm` for `battle_season`. */
  month?: string;
  limit?: number;
}): Promise<LeaderboardResponse> {
  const qs = new URLSearchParams();
  if (opts.board) qs.set('board', opts.board);
  if (opts.scope) qs.set('scope', opts.scope);
  if (opts.difficulty) qs.set('difficulty', opts.difficulty);
  if (opts.date) qs.set('date', opts.date);
  if (opts.streakMetric) qs.set('streakMetric', opts.streakMetric);
  if (opts.token) qs.set('token', opts.token);
  if (opts.catalogVersion) qs.set('catalogVersion', opts.catalogVersion);
  if (opts.month) qs.set('month', opts.month);
  if (opts.limit) qs.set('limit', String(opts.limit));
  const json = await lbFetch<unknown>(`/v1/leaderboard/${encodeURIComponent(opts.gameId)}?${qs}`);
  return leaderboardResponseSchema.parse(json);
}

export async function fetchMyLeaderboardEntry(opts: {
  gameId: string;
  board?: LeaderboardBoard;
  difficulty?: Difficulty;
  date?: string;
  token?: string;
  catalogVersion?: string;
}): Promise<{
  entry: LeaderboardResponse['entries'][number] | null;
  viewerRank: number | null;
  board: LeaderboardBoard;
}> {
  const qs = new URLSearchParams();
  if (opts.board) qs.set('board', opts.board);
  if (opts.difficulty) qs.set('difficulty', opts.difficulty);
  if (opts.date) qs.set('date', opts.date);
  if (opts.token) qs.set('token', opts.token);
  if (opts.catalogVersion) qs.set('catalogVersion', opts.catalogVersion);
  return lbFetch(`/v1/leaderboard/${encodeURIComponent(opts.gameId)}/me?${qs}`);
}

export async function fetchLeaderboardProfile(): Promise<LeaderboardProfile> {
  const json = await lbFetch<unknown>('/v1/account/leaderboard');
  return leaderboardProfileSchema.parse(json);
}

export async function updateLeaderboardProfile(patch: {
  displayName?: string;
  optIn?: boolean;
}): Promise<LeaderboardProfile> {
  const json = await lbFetch<unknown>('/v1/account/leaderboard', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return leaderboardProfileSchema.parse(json);
}

export async function listFriends(): Promise<FriendRow[]> {
  const json = await lbFetch<{ friends: FriendRow[] }>('/v1/friends');
  return json.friends;
}

export async function searchFriends(q: string): Promise<{ userId: string; displayName: string }[]> {
  const json = await lbFetch<{ users: { userId: string; displayName: string }[] }>(
    `/v1/friends/search?q=${encodeURIComponent(q)}`,
  );
  return json.users;
}

export async function requestFriend(userId: string): Promise<void> {
  await lbFetch('/v1/friends/request', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export async function acceptFriend(id: string): Promise<void> {
  await lbFetch(`/v1/friends/${encodeURIComponent(id)}/accept`, { method: 'POST' });
}

export async function removeFriend(id: string): Promise<void> {
  await lbFetch(`/v1/friends/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Summit day stats: today's figures appear once your official battle is done. */
export async function fetchSummitDayStats(
  gameId: string,
  date: string,
  difficulty = 'medium',
): Promise<SummitDayStats> {
  const json = await lbFetch<unknown>(
    `/v1/summit/${encodeURIComponent(gameId)}/stats/${encodeURIComponent(date)}?difficulty=${encodeURIComponent(difficulty)}`,
  );
  return summitDayStatsSchema.parse(json);
}

/** A ranked battle from a closed day, for the replay viewer. */
export async function fetchSummitReplay(gameId: string, playId: string): Promise<SummitReplay> {
  const json = await lbFetch<unknown>(
    `/v1/summit/${encodeURIComponent(gameId)}/replay/${encodeURIComponent(playId)}`,
  );
  return summitReplaySchema.parse(json);
}

/** A signed-in player's Summit badges (synced from their results); guests get none. */
export async function fetchSummitBadges(): Promise<SummitBadges> {
  const json = await lbFetch<unknown>('/v1/summit/badges');
  return summitBadgesSchema.parse(json);
}
