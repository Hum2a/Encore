import type { Pool } from '@neondatabase/serverless';
import type { Difficulty } from '@encore/shared';
import { glyphCatalogueVersion, parseGlyphCatalogueToken } from '@encore/game-glyph';
import { type QueryFn, withAdminDb, withRls } from '../db/client.js';

/** L1 floor: reject impossibly fast full-board clears. */
export const MIN_ELAPSED_MS = 3_000;

export type LeaderboardBoard =
  | 'daily'
  | 'streak'
  | 'week'
  | 'alltime'
  | 'catalogue'
  | 'catalogue_stats'
  | 'battle_daily'
  | 'battle_season'
  | 'battle_alltime';
export type LeaderboardScope = 'global' | 'friends';
export type StreakMetric = 'current' | 'max';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  elapsedMs?: number;
  hintsUsed?: number;
  currentStreak?: number;
  maxStreak?: number;
  clears?: number;
  bestTimeMs?: number | null;
  bestTimeSumMs?: number;
  score?: number;
  turns?: number;
  left?: number;
  hpPermille?: number;
  redKos?: number;
  outcome?: 'won' | 'lost' | 'draw';
  playId?: string;
  wins?: number;
  daysPlayed?: number;
  seasonPoints?: number;
  avgScore?: number;
  bestScore?: number;
  isSelf?: boolean;
}

/** Parse `stitch|weave|quilt|lattice|glyph*:practice:…-cat-…` curated catalogue seeds. */
export function parseCuratedCatalogueSeed(
  seed: string,
): { catalogVersion: string; token: string } | null {
  const parlance = /^parlance:practice:(parlance-cat-v1-(?:easy|medium|hard)-\d{4})$/.exec(seed);
  if (parlance) return { catalogVersion: 'parlance-v1', token: parlance[1]! };
  const stack = /^stack:practice:(stack-cat-v1-(?:easy|medium|hard)-\d{4})$/.exec(seed);
  if (stack) return { catalogVersion: 'stack-v1', token: stack[1]! };
  const kinship = /^kinship:practice:(kinship-cat-v1-(?:easy|medium|hard)-\d{4})$/.exec(seed);
  if (kinship) return { catalogVersion: 'kinship-v1', token: kinship[1]! };
  const grove = /^grove:practice:(grove-cat-v1-(?:easy|medium|hard)-\d{4})$/.exec(seed);
  if (grove) return { catalogVersion: 'grove-v1', token: grove[1]! };
  const m =
    /^(stitch|weave|quilt|lattice|glyph(?:-(?:duo|trio|quad|quint|hex|sept|octo))?):practice:(.+)$/.exec(
      seed,
    );
  if (!m) return null;
  const token = m[2]!;
  if (token.startsWith('stitch-cat-v2-')) return { catalogVersion: 'stitch-v2', token };
  if (token.startsWith('weave-cat-v1-')) return { catalogVersion: 'weave-v1', token };
  if (token.startsWith('quilt-cat-v1-')) return { catalogVersion: 'quilt-v1', token };
  if (token.startsWith('lattice-cat-v1-')) return { catalogVersion: 'lattice-v1', token };
  const glyph = parseGlyphCatalogueToken(token);
  if (glyph) return { catalogVersion: glyph.catalogVersion, token };
  return null;
}

export function catalogVersionForToken(token: string): string | null {
  if (/^parlance-cat-v1-(easy|medium|hard)-\d{4}$/.test(token)) return 'parlance-v1';
  if (/^stack-cat-v1-(easy|medium|hard)-\d{4}$/.test(token)) return 'stack-v1';
  if (/^kinship-cat-v1-(easy|medium|hard)-\d{4}$/.test(token)) return 'kinship-v1';
  if (/^grove-cat-v1-(easy|medium|hard)-\d{4}$/.test(token)) return 'grove-v1';
  if (token.startsWith('stitch-cat-v2-')) return 'stitch-v2';
  if (token.startsWith('weave-cat-v1-')) return 'weave-v1';
  if (token.startsWith('quilt-cat-v1-')) return 'quilt-v1';
  if (token.startsWith('lattice-cat-v1-')) return 'lattice-v1';
  return parseGlyphCatalogueToken(token)?.catalogVersion ?? null;
}

export async function getLeaderboardProfile(pool: Pool, userId: string) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `SELECT user_id, display_name, opt_in, opted_at, hidden, updated_at
       FROM leaderboard_profiles WHERE user_id = $1`,
      [userId],
    );
    const r = rows[0];
    if (!r) {
      return { userId, displayName: '', optIn: false, optedAt: null, hidden: false };
    }
    return {
      userId: String(r.user_id),
      displayName: String(r.display_name ?? ''),
      optIn: Boolean(r.opt_in),
      optedAt: r.opted_at ? String(r.opted_at) : null,
      hidden: Boolean(r.hidden),
    };
  });
}

export async function upsertLeaderboardProfile(
  pool: Pool,
  sessionId: string,
  userId: string,
  patch: { displayName?: string; optIn?: boolean },
) {
  return withRls(pool, sessionId, userId, async (q) => {
    const existing = await q(`SELECT * FROM leaderboard_profiles WHERE user_id = $1`, [userId]);
    const prev = existing.rows[0];
    const displayName = patch.displayName?.trim() || String(prev?.display_name ?? '') || 'Player';
    const optIn = patch.optIn !== undefined ? patch.optIn : Boolean(prev?.opt_in);
    const optedAt =
      optIn && !prev?.opt_in
        ? new Date().toISOString()
        : prev?.opted_at
          ? String(prev.opted_at)
          : optIn
            ? new Date().toISOString()
            : null;

    await q(
      `INSERT INTO leaderboard_profiles (user_id, display_name, opt_in, opted_at, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (user_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         opt_in = EXCLUDED.opt_in,
         opted_at = CASE
           WHEN EXCLUDED.opt_in AND NOT leaderboard_profiles.opt_in THEN now()
           WHEN NOT EXCLUDED.opt_in THEN NULL
           ELSE leaderboard_profiles.opted_at
         END,
         updated_at = now()`,
      [userId, displayName.slice(0, 40), optIn, optedAt],
    );

    if (!optIn) {
      await q(`DELETE FROM leaderboard_daily WHERE user_id = $1`, [userId]);
      await q(`DELETE FROM leaderboard_streaks WHERE user_id = $1`, [userId]);
      await q(`DELETE FROM leaderboard_catalogue WHERE user_id = $1`, [userId]);
      await q(`DELETE FROM leaderboard_catalogue_stats WHERE user_id = $1`, [userId]);
    }

    return getLeaderboardProfile(pool, userId);
  });
}

/** Called inside completePlay RLS transaction after a daily win. */
export async function publishDailyResult(
  q: QueryFn,
  opts: {
    userId: string;
    gameId: string;
    date: string;
    difficulty: string;
    elapsedMs: number;
    hintsUsed: number;
    playId: string;
  },
): Promise<void> {
  const { rows: profiles } = await q(
    `SELECT opt_in, hidden FROM leaderboard_profiles WHERE user_id = $1`,
    [opts.userId],
  );
  if (!profiles[0] || !profiles[0].opt_in || profiles[0].hidden) return;

  const { rows: existing } = await q(
    `SELECT elapsed_ms, hints_used, completed_at FROM leaderboard_daily
     WHERE game_id = $1 AND date = $2::date AND difficulty = $3::difficulty AND user_id = $4`,
    [opts.gameId, opts.date, opts.difficulty, opts.userId],
  );

  const prev = existing[0];
  const better =
    !prev ||
    opts.elapsedMs < Number(prev.elapsed_ms) ||
    (opts.elapsedMs === Number(prev.elapsed_ms) && opts.hintsUsed < Number(prev.hints_used ?? 0));

  if (!better) return;

  await q(
    `INSERT INTO leaderboard_daily
       (game_id, date, difficulty, user_id, elapsed_ms, hints_used, play_id, completed_at)
     VALUES ($1, $2::date, $3::difficulty, $4, $5, $6, $7, now())
     ON CONFLICT (game_id, date, difficulty, user_id) DO UPDATE SET
       elapsed_ms = EXCLUDED.elapsed_ms,
       hints_used = EXCLUDED.hints_used,
       play_id = EXCLUDED.play_id,
       completed_at = EXCLUDED.completed_at`,
    [
      opts.gameId,
      opts.date,
      opts.difficulty,
      opts.userId,
      opts.elapsedMs,
      opts.hintsUsed,
      opts.playId,
    ],
  );
}

export async function publishStreakResult(
  q: QueryFn,
  opts: { userId: string; gameId: string; currentStreak: number; maxStreak: number },
): Promise<void> {
  const { rows: profiles } = await q(
    `SELECT opt_in, hidden FROM leaderboard_profiles WHERE user_id = $1`,
    [opts.userId],
  );
  if (!profiles[0] || !profiles[0].opt_in || profiles[0].hidden) return;

  await q(
    `INSERT INTO leaderboard_streaks (game_id, user_id, current_streak, max_streak, updated_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (game_id, user_id) DO UPDATE SET
       current_streak = EXCLUDED.current_streak,
       max_streak = EXCLUDED.max_streak,
       updated_at = now()`,
    [opts.gameId, opts.userId, opts.currentStreak, opts.maxStreak],
  );
}

/** Called inside completePlay after a curated catalogue (practice) win. */
export async function publishCatalogueResult(
  q: QueryFn,
  opts: {
    userId: string;
    gameId: string;
    catalogVersion: string;
    token: string;
    elapsedMs: number;
    hintsUsed: number;
    playId: string;
  },
): Promise<void> {
  const { rows: profiles } = await q(
    `SELECT opt_in, hidden FROM leaderboard_profiles WHERE user_id = $1`,
    [opts.userId],
  );
  if (!profiles[0] || !profiles[0].opt_in || profiles[0].hidden) return;

  const { rows: existing } = await q(
    `SELECT elapsed_ms, hints_used FROM leaderboard_catalogue
     WHERE game_id = $1 AND catalog_version = $2 AND token = $3 AND user_id = $4`,
    [opts.gameId, opts.catalogVersion, opts.token, opts.userId],
  );

  const prev = existing[0];
  const isFirst = !prev;
  const better =
    isFirst ||
    opts.elapsedMs < Number(prev.elapsed_ms) ||
    (opts.elapsedMs === Number(prev.elapsed_ms) && opts.hintsUsed < Number(prev.hints_used ?? 0));

  if (!better) return;

  if (isFirst) {
    await q(
      `INSERT INTO leaderboard_catalogue_stats
         (game_id, catalog_version, user_id, clears, best_time_sum_ms, updated_at)
       VALUES ($1, $2, $3, 1, $4, now())
       ON CONFLICT (game_id, catalog_version, user_id) DO UPDATE SET
         clears = leaderboard_catalogue_stats.clears + 1,
         best_time_sum_ms = leaderboard_catalogue_stats.best_time_sum_ms + EXCLUDED.best_time_sum_ms,
         updated_at = now()`,
      [opts.gameId, opts.catalogVersion, opts.userId, opts.elapsedMs],
    );
  } else {
    const delta = opts.elapsedMs - Number(prev.elapsed_ms);
    await q(
      `UPDATE leaderboard_catalogue_stats
       SET best_time_sum_ms = best_time_sum_ms + $4,
           updated_at = now()
       WHERE game_id = $1 AND catalog_version = $2 AND user_id = $3`,
      [opts.gameId, opts.catalogVersion, opts.userId, delta],
    );
  }

  await q(
    `INSERT INTO leaderboard_catalogue
       (game_id, catalog_version, token, user_id, elapsed_ms, hints_used, play_id, completed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now())
     ON CONFLICT (game_id, catalog_version, token, user_id) DO UPDATE SET
       elapsed_ms = EXCLUDED.elapsed_ms,
       hints_used = EXCLUDED.hints_used,
       play_id = EXCLUDED.play_id,
       completed_at = EXCLUDED.completed_at`,
    [
      opts.gameId,
      opts.catalogVersion,
      opts.token,
      opts.userId,
      opts.elapsedMs,
      opts.hintsUsed,
      opts.playId,
    ],
  );
}

async function friendIds(q: QueryFn, userId: string): Promise<string[]> {
  const { rows } = await q(
    `SELECT CASE WHEN requester_id = $1::uuid THEN addressee_id ELSE requester_id END AS friend_id
     FROM friendships
     WHERE status = 'accepted'
       AND (requester_id = $1::uuid OR addressee_id = $1::uuid)`,
    [userId],
  );
  return [userId, ...rows.map((r) => String(r.friend_id))];
}

export async function listLeaderboard(
  pool: Pool,
  sessionId: string,
  userId: string | null,
  opts: {
    gameId: string;
    board: LeaderboardBoard;
    difficulty: Difficulty;
    date: string;
    scope: LeaderboardScope;
    streakMetric?: StreakMetric;
    catalogVersion?: string;
    token?: string;
    /** `yyyy-mm` for `battle_season` (defaults to the month of `date`). */
    month?: string;
    limit?: number;
  },
): Promise<{ entries: LeaderboardEntry[]; viewerRank: number | null; board: LeaderboardBoard }> {
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 100);

  return withRls(pool, sessionId, userId, async (q) => {
    let filterIds: string[] | null = null;
    if (opts.scope === 'friends') {
      if (!userId) return { entries: [], viewerRank: null, board: opts.board };
      filterIds = await friendIds(q, userId);
    }

    if (opts.board === 'catalogue') {
      const token = opts.token?.trim();
      const catalogVersion =
        opts.catalogVersion?.trim() || (token ? catalogVersionForToken(token) : null);
      if (!token || !catalogVersion) {
        throw new Error('token and catalogVersion required for catalogue board');
      }
      const params: unknown[] = [opts.gameId, catalogVersion, token, limit];
      let friendClause = '';
      if (filterIds) {
        params.push(filterIds);
        friendClause = `AND c.user_id = ANY($${params.length}::uuid[])`;
      }
      const { rows } = await q(
        `SELECT c.user_id, p.display_name, c.elapsed_ms, c.hints_used
         FROM leaderboard_catalogue c
         JOIN leaderboard_profiles p ON p.user_id = c.user_id
         WHERE c.game_id = $1 AND c.catalog_version = $2 AND c.token = $3
           AND p.opt_in = true AND p.hidden = false
           ${friendClause}
         ORDER BY c.elapsed_ms ASC, c.hints_used ASC, c.completed_at ASC
         LIMIT $4`,
        params,
      );
      const entries = rows.map((r, i) => ({
        rank: i + 1,
        userId: String(r.user_id),
        displayName: String(r.display_name),
        elapsedMs: Number(r.elapsed_ms),
        hintsUsed: Number(r.hints_used ?? 0),
        isSelf: userId === String(r.user_id),
      }));
      const viewerRank = userId ? (entries.find((e) => e.userId === userId)?.rank ?? null) : null;
      return { entries, viewerRank, board: opts.board };
    }

    if (opts.board === 'catalogue_stats') {
      const catalogVersion =
        opts.catalogVersion?.trim() ||
        (opts.gameId === 'parlance'
          ? 'parlance-v1'
          : opts.gameId === 'stack'
            ? 'stack-v1'
            : opts.gameId === 'kinship'
              ? 'kinship-v1'
              : opts.gameId === 'grove'
                ? 'grove-v1'
                : opts.gameId === 'weave'
                  ? 'weave-v1'
                  : opts.gameId === 'stitch'
                    ? 'stitch-v2'
                    : opts.gameId === 'quilt'
                      ? 'quilt-v1'
                      : opts.gameId === 'lattice'
                        ? 'lattice-v1'
                        : opts.gameId.startsWith('glyph')
                          ? glyphCatalogueVersion(opts.gameId)
                          : null);
      if (!catalogVersion) throw new Error('catalogVersion required for catalogue_stats board');
      const params: unknown[] = [opts.gameId, catalogVersion, limit];
      let friendClause = '';
      if (filterIds) {
        params.push(filterIds);
        friendClause = `AND s.user_id = ANY($${params.length}::uuid[])`;
      }
      const { rows } = await q(
        `SELECT s.user_id, p.display_name, s.clears, s.best_time_sum_ms
         FROM leaderboard_catalogue_stats s
         JOIN leaderboard_profiles p ON p.user_id = s.user_id
         WHERE s.game_id = $1 AND s.catalog_version = $2
           AND p.opt_in = true AND p.hidden = false
           ${friendClause}
         ORDER BY s.clears DESC, s.best_time_sum_ms ASC, s.updated_at ASC
         LIMIT $3`,
        params,
      );
      const entries = rows.map((r, i) => ({
        rank: i + 1,
        userId: String(r.user_id),
        displayName: String(r.display_name),
        clears: Number(r.clears),
        bestTimeSumMs: Number(r.best_time_sum_ms),
        isSelf: userId === String(r.user_id),
      }));
      const viewerRank = userId ? (entries.find((e) => e.userId === userId)?.rank ?? null) : null;
      return { entries, viewerRank, board: opts.board };
    }

    if (opts.board === 'daily') {
      const params: unknown[] = [opts.gameId, opts.date, opts.difficulty, limit];
      let friendClause = '';
      if (filterIds) {
        params.push(filterIds);
        friendClause = `AND d.user_id = ANY($${params.length}::uuid[])`;
      }
      const { rows } = await q(
        `SELECT d.user_id, p.display_name, d.elapsed_ms, d.hints_used, d.completed_at
         FROM leaderboard_daily d
         JOIN leaderboard_profiles p ON p.user_id = d.user_id
         WHERE d.game_id = $1 AND d.date = $2::date AND d.difficulty = $3::difficulty
           AND p.opt_in = true AND p.hidden = false
           ${friendClause}
         ORDER BY d.elapsed_ms ASC, d.hints_used ASC, d.completed_at ASC
         LIMIT $4`,
        params,
      );
      const entries = rows.map((r, i) => ({
        rank: i + 1,
        userId: String(r.user_id),
        displayName: String(r.display_name),
        elapsedMs: Number(r.elapsed_ms),
        hintsUsed: Number(r.hints_used ?? 0),
        isSelf: userId === String(r.user_id),
      }));
      const viewerRank = userId
        ? (entries.find((e) => e.userId === userId)?.rank ??
          (await viewerDailyRank(q, opts, userId)))
        : null;
      return { entries, viewerRank, board: opts.board };
    }

    if (
      opts.board === 'battle_daily' ||
      opts.board === 'battle_season' ||
      opts.board === 'battle_alltime'
    ) {
      return listBattleBoard(q, { ...opts, board: opts.board, limit, filterIds }, userId);
    }

    if (opts.board === 'streak') {
      const metric = opts.streakMetric === 'max' ? 'max_streak' : 'current_streak';
      const params: unknown[] = [opts.gameId, limit];
      let friendClause = '';
      if (filterIds) {
        params.push(filterIds);
        friendClause = `AND s.user_id = ANY($${params.length}::uuid[])`;
      }
      const { rows } = await q(
        `SELECT s.user_id, p.display_name, s.current_streak, s.max_streak
         FROM leaderboard_streaks s
         JOIN leaderboard_profiles p ON p.user_id = s.user_id
         WHERE s.game_id = $1 AND p.opt_in = true AND p.hidden = false
           ${friendClause}
         ORDER BY s.${metric} DESC, s.updated_at ASC
         LIMIT $2`,
        params,
      );
      const entries = rows.map((r, i) => ({
        rank: i + 1,
        userId: String(r.user_id),
        displayName: String(r.display_name),
        currentStreak: Number(r.current_streak),
        maxStreak: Number(r.max_streak),
        isSelf: userId === String(r.user_id),
      }));
      const viewerRank = userId ? (entries.find((e) => e.userId === userId)?.rank ?? null) : null;
      return { entries, viewerRank, board: opts.board };
    }

    // week / alltime — clear counts from leaderboard_daily
    const weekClause =
      opts.board === 'week'
        ? `AND d.date >= date_trunc('week', $2::date)::date AND d.date < date_trunc('week', $2::date)::date + 7`
        : '';
    const params: unknown[] = [opts.gameId, opts.date, opts.difficulty, limit];
    let friendClause = '';
    if (filterIds) {
      params.push(filterIds);
      friendClause = `AND d.user_id = ANY($${params.length}::uuid[])`;
    }
    const { rows } = await q(
      `SELECT d.user_id, p.display_name,
              COUNT(*)::int AS clears,
              MIN(d.elapsed_ms)::int AS best_time_ms
       FROM leaderboard_daily d
       JOIN leaderboard_profiles p ON p.user_id = d.user_id
       WHERE d.game_id = $1 AND d.difficulty = $3::difficulty
         AND p.opt_in = true AND p.hidden = false
         ${weekClause}
         ${friendClause}
       GROUP BY d.user_id, p.display_name
       ORDER BY clears DESC, best_time_ms ASC NULLS LAST
       LIMIT $4`,
      params,
    );
    const entries = rows.map((r, i) => ({
      rank: i + 1,
      userId: String(r.user_id),
      displayName: String(r.display_name),
      clears: Number(r.clears),
      bestTimeMs: r.best_time_ms === null ? null : Number(r.best_time_ms),
      isSelf: userId === String(r.user_id),
    }));
    const viewerRank = userId ? (entries.find((e) => e.userId === userId)?.rank ?? null) : null;
    return { entries, viewerRank, board: opts.board };
  });
}

type BattleBoard = 'battle_daily' | 'battle_season' | 'battle_alltime';

/** Summit boards (section 10.2). Ranks follow section 10.1; hidden entries never show. */
async function listBattleBoard(
  q: QueryFn,
  opts: {
    gameId: string;
    board: BattleBoard;
    /** Difficulty tier: each tier has its own boards (0019). */
    difficulty: string;
    date: string;
    month?: string;
    limit: number;
    filterIds: string[] | null;
  },
  userId: string | null,
): Promise<{ entries: LeaderboardEntry[]; viewerRank: number | null; board: LeaderboardBoard }> {
  const visible = `p.opt_in = true AND p.hidden = false`;
  const scoped = (column: string, params: unknown[]) => {
    if (!opts.filterIds) return '';
    params.push(opts.filterIds);
    return `AND ${column} = ANY($${params.length}::uuid[])`;
  };
  /** Always include the viewer's own row (pinned in the UI), bound as a parameter. */
  const self = (params: unknown[]) => {
    if (!userId) return '';
    params.push(userId);
    return `OR user_id = $${params.length}::uuid`;
  };
  const rankOf = (entries: LeaderboardEntry[]) =>
    userId ? (entries.find((e) => e.userId === userId)?.rank ?? null) : null;

  if (opts.board === 'battle_daily') {
    const params: unknown[] = [opts.gameId, opts.date, opts.difficulty];
    const friendClause = scoped('d.user_id', params);
    const { rows } = await q(
      `WITH ranked AS (
         SELECT d.user_id, p.display_name, d.score, d.turns, d.mons_left, d.hp_permille,
                d.red_kos, d.outcome, d.play_id, d.coached,
                ROW_NUMBER() OVER (ORDER BY d.score DESC, d.turns ASC, d.completed_at ASC) AS rank
         FROM leaderboard_battle_daily d
         JOIN leaderboard_profiles p ON p.user_id = d.user_id
         WHERE d.game_id = $1 AND d.date = $2::date AND d.difficulty = $3
           AND d.hidden = false AND ${visible}
           ${friendClause}
       )
       SELECT * FROM ranked WHERE rank <= ${Number(opts.limit)}
         ${self(params)}
       ORDER BY rank`,
      params,
    );
    const entries: LeaderboardEntry[] = rows.map((r) => ({
      rank: Number(r.rank),
      userId: String(r.user_id),
      displayName: String(r.display_name),
      score: Number(r.score),
      turns: Number(r.turns),
      left: Number(r.mons_left),
      hpPermille: Number(r.hp_permille),
      redKos: Number(r.red_kos),
      outcome: String(r.outcome) as 'won' | 'lost' | 'draw',
      playId: String(r.play_id),
      ...(r.coached ? { coached: true } : {}),
      isSelf: userId === String(r.user_id),
    }));
    return { entries, viewerRank: rankOf(entries), board: opts.board };
  }

  if (opts.board === 'battle_season') {
    const month = opts.month ?? opts.date.slice(0, 7);
    const params: unknown[] = [opts.gameId, month, opts.difficulty];
    const friendClause = scoped('s.user_id', params);
    const { rows } = await q(
      `WITH ranked AS (
         SELECT s.user_id, p.display_name, s.points, s.days_played, s.wins,
                ROW_NUMBER() OVER (
                  ORDER BY s.points DESC, s.wins DESC, s.days_played ASC, s.updated_at ASC
                ) AS rank
         FROM leaderboard_battle_season s
         JOIN leaderboard_profiles p ON p.user_id = s.user_id
         WHERE s.game_id = $1 AND s.month = $2 AND s.difficulty = $3 AND ${visible}
           ${friendClause}
       )
       SELECT * FROM ranked WHERE rank <= ${Number(opts.limit)}
         ${self(params)}
       ORDER BY rank`,
      params,
    );
    const entries: LeaderboardEntry[] = rows.map((r) => ({
      rank: Number(r.rank),
      userId: String(r.user_id),
      displayName: String(r.display_name),
      seasonPoints: Number(r.points),
      daysPlayed: Number(r.days_played),
      wins: Number(r.wins),
      isSelf: userId === String(r.user_id),
    }));
    return { entries, viewerRank: rankOf(entries), board: opts.board };
  }

  // All-time: total wins, then average score (hidden days excluded).
  const params: unknown[] = [opts.gameId, opts.difficulty];
  const friendClause = scoped('d.user_id', params);
  const { rows } = await q(
    `WITH totals AS (
       SELECT d.user_id, p.display_name,
              COUNT(*) FILTER (WHERE d.outcome = 'won')::int AS wins,
              COUNT(*)::int AS days,
              ROUND(AVG(d.score))::int AS avg_score,
              MAX(d.score)::int AS best_score
       FROM leaderboard_battle_daily d
       JOIN leaderboard_profiles p ON p.user_id = d.user_id
       WHERE d.game_id = $1 AND d.difficulty = $2 AND d.hidden = false AND ${visible}
         ${friendClause}
       GROUP BY d.user_id, p.display_name
     ), ranked AS (
       SELECT *, ROW_NUMBER() OVER (ORDER BY wins DESC, avg_score DESC, best_score DESC) AS rank
       FROM totals
     )
     SELECT * FROM ranked WHERE rank <= ${Number(opts.limit)}
       ${self(params)}
     ORDER BY rank`,
    params,
  );
  const entries: LeaderboardEntry[] = rows.map((r) => ({
    rank: Number(r.rank),
    userId: String(r.user_id),
    displayName: String(r.display_name),
    wins: Number(r.wins),
    daysPlayed: Number(r.days),
    avgScore: Number(r.avg_score),
    bestScore: Number(r.best_score),
    isSelf: userId === String(r.user_id),
  }));
  return { entries, viewerRank: rankOf(entries), board: opts.board };
}

async function viewerDailyRank(
  q: QueryFn,
  opts: { gameId: string; date: string; difficulty: string },
  userId: string,
): Promise<number | null> {
  const { rows } = await q(
    `WITH ranked AS (
       SELECT d.user_id,
              ROW_NUMBER() OVER (
                ORDER BY d.elapsed_ms ASC, d.hints_used ASC, d.completed_at ASC
              ) AS rank
       FROM leaderboard_daily d
       JOIN leaderboard_profiles p ON p.user_id = d.user_id
       WHERE d.game_id = $1 AND d.date = $2::date AND d.difficulty = $3::difficulty
         AND p.opt_in = true AND p.hidden = false
     )
     SELECT rank FROM ranked WHERE user_id = $4::uuid`,
    [opts.gameId, opts.date, opts.difficulty, userId],
  );
  return rows[0] ? Number(rows[0].rank) : null;
}

/* ── Friends ─────────────────────────────────────────────────────────────── */

export async function listFriends(pool: Pool, sessionId: string, userId: string) {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(
      `SELECT f.id, f.status, f.requester_id, f.addressee_id, f.created_at,
              CASE WHEN f.requester_id = $1::uuid THEN f.addressee_id ELSE f.requester_id END AS other_id,
              COALESCE(p.display_name, u.name, 'Player') AS display_name
       FROM friendships f
       LEFT JOIN leaderboard_profiles p ON p.user_id = CASE
         WHEN f.requester_id = $1::uuid THEN f.addressee_id ELSE f.requester_id END
       LEFT JOIN users u ON u.id = CASE
         WHEN f.requester_id = $1::uuid THEN f.addressee_id ELSE f.requester_id END
       WHERE f.requester_id = $1::uuid OR f.addressee_id = $1::uuid
       ORDER BY f.updated_at DESC`,
      [userId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      status: String(r.status),
      otherUserId: String(r.other_id),
      displayName: String(r.display_name),
      incoming: String(r.addressee_id) === userId && r.status === 'pending',
      createdAt: String(r.created_at),
    }));
  });
}

export async function requestFriend(
  pool: Pool,
  sessionId: string,
  userId: string,
  targetUserId: string,
) {
  if (targetUserId === userId) throw new Error('Cannot friend yourself');
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(
      `INSERT INTO friendships (requester_id, addressee_id, status)
       VALUES ($1, $2, 'pending')
       ON CONFLICT (requester_id, addressee_id) DO UPDATE SET
         status = CASE
           WHEN friendships.status = 'blocked' THEN friendships.status
           ELSE 'pending'
         END,
         updated_at = now()
       RETURNING *`,
      [userId, targetUserId],
    );
    return rows[0];
  });
}

export async function acceptFriend(
  pool: Pool,
  sessionId: string,
  userId: string,
  friendshipId: string,
) {
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(
      `UPDATE friendships SET status = 'accepted', updated_at = now()
       WHERE id = $1 AND addressee_id = $2 AND status = 'pending'
       RETURNING *`,
      [friendshipId, userId],
    );
    if (!rows[0]) throw new Error('Friend request not found');
    return rows[0];
  });
}

export async function removeFriend(
  pool: Pool,
  sessionId: string,
  userId: string,
  friendshipId: string,
) {
  return withRls(pool, sessionId, userId, async (q) => {
    await q(
      `DELETE FROM friendships
       WHERE id = $1 AND (requester_id = $2 OR addressee_id = $2)`,
      [friendshipId, userId],
    );
    return { ok: true as const };
  });
}

export async function searchLeaderboardUsers(
  pool: Pool,
  sessionId: string,
  userId: string,
  qstr: string,
) {
  const qclean = qstr.trim().slice(0, 40);
  if (!qclean) return [];
  return withRls(pool, sessionId, userId, async (q) => {
    const { rows } = await q(
      `SELECT user_id, display_name FROM leaderboard_profiles
       WHERE opt_in = true AND hidden = false
         AND display_name ILIKE $1
         AND user_id <> $2::uuid
       ORDER BY display_name ASC LIMIT 20`,
      [`%${qclean}%`, userId],
    );
    return rows.map((r) => ({
      userId: String(r.user_id),
      displayName: String(r.display_name),
    }));
  });
}

/* ── Admin ───────────────────────────────────────────────────────────────── */

export async function adminHideLeaderboardUser(pool: Pool, targetUserId: string, hidden: boolean) {
  return withAdminDb(pool, async (q) => {
    await q(`UPDATE leaderboard_profiles SET hidden = $2, updated_at = now() WHERE user_id = $1`, [
      targetUserId,
      hidden,
    ]);
    return { ok: true as const };
  });
}

/**
 * Staff moderation of one Summit daily entry. The season rollup moves with it,
 * and the audit row is written in the same transaction.
 */
export async function adminHideBattleEntry(
  pool: Pool,
  opts: {
    actorId: string;
    gameId: string;
    date: string;
    userId: string;
    hidden: boolean;
    /** Defaults to medium (boards are per tier since 0019). */
    difficulty?: string;
  },
  writeAuditRow: (
    q: QueryFn,
    actorId: string,
    action: string,
    targetType: string,
    targetId: string,
    meta: Record<string, unknown>,
  ) => Promise<void>,
): Promise<{ changed: boolean }> {
  return withAdminDb(pool, async (q) => {
    const difficulty = opts.difficulty ?? 'medium';
    const { rows } = await q(
      `UPDATE leaderboard_battle_daily SET hidden = $4
       WHERE game_id = $1 AND date = $2::date AND user_id = $3::uuid AND hidden <> $4
         AND difficulty = $5
       RETURNING score, outcome`,
      [opts.gameId, opts.date, opts.userId, opts.hidden, difficulty],
    );
    const row = rows[0];
    if (row) {
      const sign = opts.hidden ? -1 : 1;
      await q(
        `UPDATE leaderboard_battle_season SET
           points = GREATEST(0, points + $4),
           days_played = GREATEST(0, days_played + $5),
           wins = GREATEST(0, wins + $6),
           updated_at = now()
         WHERE game_id = $1 AND month = $2 AND user_id = $3::uuid AND difficulty = $7`,
        [
          opts.gameId,
          opts.date.slice(0, 7),
          opts.userId,
          sign * Number(row.score),
          sign,
          row.outcome === 'won' ? sign : 0,
          difficulty,
        ],
      );
    }
    await writeAuditRow(
      q,
      opts.actorId,
      'leaderboard.battle.hide',
      'leaderboard_battle_daily',
      `${opts.gameId}:${opts.date}:${opts.userId}`,
      { hidden: opts.hidden, changed: Boolean(row), difficulty },
    );
    return { changed: Boolean(row) };
  });
}

export async function adminForceOptOut(pool: Pool, targetUserId: string) {
  return withAdminDb(pool, async (q) => {
    await q(
      `UPDATE leaderboard_profiles SET opt_in = false, opted_at = NULL, updated_at = now()
       WHERE user_id = $1`,
      [targetUserId],
    );
    await q(`DELETE FROM leaderboard_daily WHERE user_id = $1`, [targetUserId]);
    await q(`DELETE FROM leaderboard_streaks WHERE user_id = $1`, [targetUserId]);
    await q(`DELETE FROM leaderboard_catalogue WHERE user_id = $1`, [targetUserId]);
    await q(`DELETE FROM leaderboard_catalogue_stats WHERE user_id = $1`, [targetUserId]);
    return { ok: true as const };
  });
}
