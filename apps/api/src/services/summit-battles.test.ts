import type { PGlite } from '@electric-sql/pglite';
import type { Pool } from '@neondatabase/serverless';
import type { TurnRecord } from '@encore/battle-engine';
import { asEncoreApp, bootTestDatabase } from '@encore/db/testing';
import { dailySeed } from '@encore/engine-core';
import {
  battlePayload,
  battleScore,
  generateSummit,
  resultFromState,
  summitContent,
  summitGameModule,
  withTier,
  type SummitPlayState,
  type SummitPuzzle,
} from '@encore/game-summit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { QueryFn } from '../db/client.js';
import { listLeaderboard } from './leaderboard.js';
import { syncSummitBadges } from './summit-badges.js';
import { BattleRejected, publishBattleResult, type BattlePlayRow } from './summit-battles.js';
import { getSummitDayStats, getSummitReplay } from './summit-stats.js';

const DATE = '2026-11-02';
const NOW = new Date(`${DATE}T18:00:00Z`);
const USERS = {
  ash: '11111111-1111-4111-8111-111111111111',
  gary: '22222222-2222-4222-8222-222222222222',
  misty: '33333333-3333-4333-8333-333333333333',
} as const;
const SESSIONS = {
  ash: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  gary: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  misty: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  guest: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
} as const;

const official = generateSummit(
  summitContent,
  'summit',
  dailySeed('summit', DATE, 'medium'),
  DATE,
).puzzle;

/** A structurally valid worker record. */
function record(turn: number, opts: { won?: boolean; lost?: boolean; rKos?: number } = {}) {
  const side = (fainted: number, hp: number) =>
    Array.from({ length: 6 }, (_, slot) => ({
      slot,
      species: `mon${slot}`,
      name: `mon${slot}`,
      hp: slot < fainted ? 0 : hp,
      maxhp: 300,
      status: '',
      fainted: slot < fainted,
      item: '',
      ability: '',
      boosts: {},
    }));
  const outcome = opts.won ? 'won' : opts.lost ? 'lost' : 'playing';
  return {
    action: { type: 'move', idx: 0 },
    logHash: turn * 101,
    outcome,
    snapshot: {
      p: side(opts.lost ? 6 : opts.won ? 3 : 0, 150),
      r: side(opts.won ? 6 : (opts.rKos ?? 0), 300),
      pa: 0,
      ra: 0,
      turn,
      outcome,
      needSwitch: false,
      canSwitch: true,
      switches: [],
      moves: [],
    },
  } as TurnRecord;
}

function battle(
  turns: number,
  end: { won?: boolean; lost?: boolean; rKos?: number },
  puzzle: SummitPuzzle = official,
) {
  let state: SummitPlayState = summitGameModule.applyMove(summitGameModule.init(puzzle), {
    type: 'start',
  }).state;
  for (let t = 1; t <= turns; t++) {
    const last = t === turns;
    state = summitGameModule.applyMove(state, {
      type: 'turn',
      record: last ? record(t, end) : record(t, { rKos: end.rKos ?? 0 }),
    }).state;
  }
  return state;
}

const win = (turns = 10) => battle(turns, { won: true });
const loss = (rKos: number) => battle(12, { lost: true, rKos });

function query(client: PGlite): QueryFn {
  return async (text, params) => ({
    rows: (await client.query(text, params as unknown[])).rows as Record<string, unknown>[],
  });
}

/** Enough of `Pool` for `withRls` / `withAdminDb` on top of PGlite. */
function fakePool(client: PGlite): Pool {
  return {
    connect: async () => ({
      query: (text: string, params?: unknown[]) => client.query(text, params),
      release: () => undefined,
    }),
  } as unknown as Pool;
}

let client: PGlite;
let playCount = 0;

async function newPlay(
  who: keyof typeof SESSIONS,
  mode: 'daily' | 'practice' = 'daily',
  difficulty = 'medium',
) {
  playCount += 1;
  const id = `eeeeeeee-eeee-4eee-8eee-${String(playCount).padStart(12, '0')}`;
  const user = who === 'guest' ? null : USERS[who];
  await client.query(
    `INSERT INTO plays (id, session_id, user_id, game_id, mode, difficulty, seed, status, date)
     VALUES ($1, $2, $3, 'summit', $4, $6::difficulty, 's', 'started', $5)`,
    [id, SESSIONS[who], user, mode, mode === 'daily' ? DATE : null, difficulty],
  );
  const row: BattlePlayRow = {
    id,
    session_id: SESSIONS[who],
    game_id: 'summit',
    mode,
    date: mode === 'daily' ? DATE : null,
    difficulty,
  };
  return row;
}

async function publish(
  who: keyof typeof SESSIONS,
  state: SummitPlayState,
  opts: {
    mode?: 'daily' | 'practice';
    tamper?: Record<string, unknown>;
    status?: string;
    difficulty?: string;
  } = {},
) {
  const play = await newPlay(who, opts.mode, opts.difficulty);
  if (opts.mode === 'practice') play.date = null;
  const userId = who === 'guest' ? null : USERS[who];
  const payload = { ...battlePayload(state)!, ...(opts.tamper ?? {}) };
  const outcome = resultFromState(state)!.outcome;
  return asEncoreApp(client, SESSIONS[who], userId, () =>
    publishBattleResult(query(client), {
      play,
      userId,
      status: (opts.status ?? (outcome === 'won' ? 'completed' : 'failed')) as
        'completed' | 'failed',
      battle: payload,
      elapsedMs: 60_000,
      now: NOW,
    }),
  );
}

beforeEach(async () => {
  client = await bootTestDatabase();
  playCount = 0;
  await client.exec(`
    INSERT INTO users (id, email, name, role) VALUES
      ('${USERS.ash}', 'ash@example.com', '', 'user'),
      ('${USERS.gary}', 'gary@example.com', '', 'user'),
      ('${USERS.misty}', 'misty@example.com', '', 'user');
    INSERT INTO sessions (id, user_id) VALUES
      ('${SESSIONS.ash}', '${USERS.ash}'),
      ('${SESSIONS.gary}', '${USERS.gary}'),
      ('${SESSIONS.misty}', '${USERS.misty}'),
      ('${SESSIONS.guest}', NULL);
    INSERT INTO leaderboard_profiles (user_id, display_name, opt_in) VALUES
      ('${USERS.ash}', 'Ash', true),
      ('${USERS.gary}', 'Gary', false),
      ('${USERS.misty}', 'Misty', true);
  `);
}, 60_000);

afterEach(async () => {
  await client.close();
});

const count = async (sql: string) => Number((await client.query<{ n: number }>(sql)).rows[0]!.n);

describe('publishBattleResult', () => {
  it('stores and ranks a first official daily win with the server-computed score', async () => {
    const state = win();
    const result = await publish('ash', state);
    expect(result).toEqual({ score: battleScore(resultFromState(state)!).score, ranked: true });
    const row = (
      await client.query<{ score: number; mons_left: number }>(
        `SELECT score, mons_left FROM leaderboard_battle_daily WHERE user_id = '${USERS.ash}'`,
      )
    ).rows[0];
    expect(row).toEqual({ score: result.score, mons_left: 3 });
    const season = (
      await client.query(`SELECT points, days_played, wins FROM leaderboard_battle_season`)
    ).rows[0];
    expect(season).toEqual({ points: result.score, days_played: 1, wins: 1 });
    expect(await count(`SELECT plays AS n FROM battle_daily_stats`)).toBe(1);
  });

  it('keeps separate boards, seasons and stats per difficulty tier', async () => {
    const medium = await publish('ash', win(10));
    const hardState = battle(14, { won: true }, withTier(official, 'hard'));
    const hard = await publish('ash', hardState, { difficulty: 'hard' });
    expect(hard.ranked).toBe(true);
    const rows = (
      await client.query<{ difficulty: string; score: number }>(
        `SELECT difficulty, score FROM leaderboard_battle_daily ORDER BY difficulty`,
      )
    ).rows;
    expect(rows).toEqual([
      { difficulty: 'hard', score: hard.score },
      { difficulty: 'medium', score: medium.score },
    ]);
    expect(await count(`SELECT COUNT(*)::int AS n FROM leaderboard_battle_season`)).toBe(2);
    expect(await count(`SELECT COUNT(*)::int AS n FROM battle_daily_stats`)).toBe(2);
    expect(
      await count(`SELECT COUNT(*)::int AS n FROM battle_results WHERE difficulty = 'hard'`),
    ).toBe(1);
    // A hard journal cannot be filed as a medium (or easy) play.
    await expect(publish('misty', hardState)).rejects.toThrow(/tier/);
    await expect(publish('misty', win(), { difficulty: 'easy' })).rejects.toThrow(/tier/);
  });

  it('ranks only the first official attempt per player and day', async () => {
    const first = await publish('ash', loss(2));
    const second = await publish('ash', win());
    expect(first.ranked).toBe(true);
    expect(second.ranked).toBe(false);
    expect(await count(`SELECT count(*)::int AS n FROM battle_results`)).toBe(2);
    expect(await count(`SELECT score AS n FROM leaderboard_battle_daily`)).toBe(first.score);
  });

  it('keeps opted-out players, guests and practice off the board', async () => {
    expect((await publish('gary', win())).ranked).toBe(false);
    expect((await publish('guest', win())).ranked).toBe(false);
    const practice = generateSummit(summitContent, 'summit', 'practice-seed').puzzle;
    const practiceWin = (() => {
      let s = summitGameModule.applyMove(summitGameModule.init(practice as SummitPuzzle), {
        type: 'start',
      }).state;
      for (let t = 1; t <= 8; t++) {
        s = summitGameModule.applyMove(s, {
          type: 'turn',
          record: t === 8 ? record(t, { won: true }) : record(t),
        }).state;
      }
      return s;
    })();
    expect((await publish('misty', practiceWin, { mode: 'practice' })).ranked).toBe(false);
    expect(await count(`SELECT count(*)::int AS n FROM leaderboard_battle_daily`)).toBe(0);
    expect(await count(`SELECT count(*)::int AS n FROM battle_results`)).toBe(3);
    // Official dailies count into the day stats; practice does not.
    expect(await count(`SELECT plays AS n FROM battle_daily_stats`)).toBe(2);
  });

  it('never trusts a tampered result and writes nothing', async () => {
    await expect(publish('ash', win(), { tamper: { redKos: 5 } })).rejects.toBeInstanceOf(
      BattleRejected,
    );
    await expect(
      publish('ash', win(), { tamper: { score: 1000, left: 6, hpPermille: 1001 } }),
    ).rejects.toThrow();
    await expect(publish('ash', loss(1), { status: 'completed' })).rejects.toThrow(
      'status does not match',
    );
    expect(await count(`SELECT count(*)::int AS n FROM battle_results`)).toBe(0);
  });
});

describe('badges and the coach flag', () => {
  const badges = async (user: string) =>
    (
      await client.query<{ badge_id: string }>(
        `SELECT badge_id FROM user_badges WHERE user_id = '${user}' ORDER BY badge_id`,
      )
    ).rows.map((r) => r.badge_id);

  it('awards badges for official wins only, for signed-in players', async () => {
    await publish('ash', win(8));
    // No switches at all: Stand firm too.
    expect(await badges(USERS.ash)).toEqual(['first-win', 'no-switch', 'speedrun']);
    await publish('misty', win(), { mode: 'practice' });
    expect(await badges(USERS.misty)).toEqual([]);
    await publish('guest', win(8));
    expect(await count(`SELECT count(*)::int AS n FROM user_badges`)).toBe(3);
    await publish('gary', loss(3));
    expect(await badges(USERS.gary)).toEqual([]);
  });

  it('marks coached results on battle_results and the board', async () => {
    let state = summitGameModule.applyMove(summitGameModule.init(official), {
      type: 'coach',
    }).state;
    state = summitGameModule.applyMove(state, { type: 'start' }).state;
    for (let t = 1; t <= 10; t++) {
      state = summitGameModule.applyMove(state, {
        type: 'turn',
        record: t === 10 ? record(t, { won: true }) : record(t),
      }).state;
    }
    const result = await publish('ash', state);
    expect(result.score).toBe(battleScore(resultFromState(state)!).score);
    expect(
      (await client.query<{ coached: boolean }>(`SELECT coached FROM battle_results`)).rows.map(
        (r) => r.coached,
      ),
    ).toEqual([true]);
    expect((await client.query(`SELECT coached FROM leaderboard_battle_daily`)).rows).toEqual([
      { coached: true },
    ]);
  });

  it('re-derives missing badges from history when listed', async () => {
    await publish('ash', win(8));
    await client.query(`DELETE FROM user_badges`);
    const listed = await syncSummitBadges(fakePool(client), SESSIONS.ash, USERS.ash);
    // Stand firm needs the switch count, so it is only awarded at publish time.
    expect(listed.badges.map((b) => b.id).sort()).toEqual(['first-win', 'speedrun']);
    expect(listed.badges[0]).toMatchObject({ gameId: 'summit' });
  });
});

describe('Summit boards and stats', () => {
  const pool = () => fakePool(client);
  const board = (
    who: keyof typeof USERS,
    b: 'battle_daily' | 'battle_season' | 'battle_alltime',
    scope: 'global' | 'friends' = 'global',
  ) =>
    listLeaderboard(pool(), SESSIONS[who], USERS[who], {
      gameId: 'summit',
      board: b,
      difficulty: 'medium',
      date: DATE,
      scope,
    });

  it('ranks every win above every loss, and fills season and all-time boards', async () => {
    await publish('ash', loss(5));
    await publish('misty', win(20));
    const daily = await board('ash', 'battle_daily');
    expect(daily.entries.map((e) => [e.displayName, e.outcome])).toEqual([
      ['Misty', 'won'],
      ['Ash', 'lost'],
    ]);
    expect(daily.viewerRank).toBe(2);
    const season = await board('ash', 'battle_season');
    expect(season.entries[0]).toMatchObject({ displayName: 'Misty', wins: 1, daysPlayed: 1 });
    const alltime = await board('misty', 'battle_alltime');
    expect(alltime.entries[0]).toMatchObject({ displayName: 'Misty', wins: 1, isSelf: true });
  });

  it('scopes to friends', async () => {
    await publish('ash', win());
    await publish('misty', win(12));
    expect(
      (await board('ash', 'battle_daily', 'friends')).entries.map((e) => e.displayName),
    ).toEqual(['Ash']);
    await client.exec(`
      INSERT INTO friendships (requester_id, addressee_id, status)
      VALUES ('${USERS.ash}', '${USERS.misty}', 'accepted')
    `);
    expect((await board('ash', 'battle_daily', 'friends')).entries).toHaveLength(2);
  });

  it('hides today’s stats until the caller has finished, then gives a percentile', async () => {
    await publish('ash', loss(1));
    await publish('misty', win());
    const before = await getSummitDayStats(pool(), SESSIONS.gary, USERS.gary, 'summit', DATE, DATE);
    expect(before).toMatchObject({ available: false, plays: 0, viewer: null });
    const after = await getSummitDayStats(
      pool(),
      SESSIONS.misty,
      USERS.misty,
      'summit',
      DATE,
      DATE,
    );
    expect(after).toMatchObject({ available: true, plays: 2, wins: 1 });
    expect(after.viewer).toMatchObject({ outcome: 'won', percentile: 100, rank: 1 });
    // Once the day has closed, anyone may see it.
    const closed = await getSummitDayStats(
      pool(),
      SESSIONS.gary,
      USERS.gary,
      'summit',
      DATE,
      '2026-11-03',
    );
    expect(closed).toMatchObject({ available: true, closed: true, plays: 2 });
  });

  it('serves replays only for closed days and visible entries', async () => {
    await publish('misty', win());
    const playId = (await board('misty', 'battle_daily')).entries[0]!.playId!;
    expect(await getSummitReplay(pool(), 'summit', playId, DATE)).toBeNull();
    const replay = await getSummitReplay(pool(), 'summit', playId, '2026-11-03');
    expect(replay).toMatchObject({ displayName: 'Misty', outcome: 'won', date: DATE });
    expect((replay!.journal as { puzzle: string }).puzzle).toMatch(/^S1\|summit\|/);
    await client.exec(
      `UPDATE leaderboard_profiles SET opt_in = false WHERE user_id = '${USERS.misty}'`,
    );
    expect(await getSummitReplay(pool(), 'summit', playId, '2026-11-03')).toBeNull();
  });
});
