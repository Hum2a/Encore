#!/usr/bin/env node
/**
 * Seed reference + leaderboard demo data for local development.
 * Skips when DATABASE_URL unset. Idempotent (upserts by fixed demo UUIDs).
 *
 * Demo accounts use emails under @seed.encore.local (not real inboxes).
 * Opt in on your own account separately — this populates the Global board so
 * you can see ranking UI without needing multiple real players.
 */

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.log('[db:seed] skipped — no DATABASE_URL');
  process.exit(0);
}

/** Fixed UUIDs so re-running seed is stable. */
const DEMO = [
  {
    id: 'a1111111-1111-4111-8111-111111111111',
    email: 'seed-aria@seed.encore.local',
    name: 'Aria',
    displayName: 'Aria',
    easyMs: 42_100,
    hints: 0,
    current: 12,
    max: 18,
  },
  {
    id: 'a2222222-2222-4222-8222-222222222222',
    email: 'seed-blake@seed.encore.local',
    name: 'Blake',
    displayName: 'Blake',
    easyMs: 58_400,
    hints: 1,
    current: 7,
    max: 14,
  },
  {
    id: 'a3333333-3333-4333-8333-333333333333',
    email: 'seed-casey@seed.encore.local',
    name: 'Casey',
    displayName: 'Casey',
    easyMs: 71_200,
    hints: 0,
    current: 3,
    max: 9,
  },
  {
    id: 'a4444444-4444-4444-8444-444444444444',
    email: 'seed-drew@seed.encore.local',
    name: 'Drew',
    displayName: 'Drew',
    easyMs: 89_500,
    hints: 2,
    current: 1,
    max: 5,
  },
  {
    id: 'a5555555-5555-4555-8555-555555555555',
    email: 'seed-eden@seed.encore.local',
    name: 'Eden',
    displayName: 'Eden',
    easyMs: 104_800,
    hints: 3,
    current: 0,
    max: 2,
  },
  {
    id: 'a6666666-6666-4666-8666-666666666666',
    email: 'seed-finn@seed.encore.local',
    name: 'Finn',
    displayName: 'Finn',
    easyMs: 126_300,
    hints: 1,
    current: 4,
    max: 4,
  },
  {
    id: 'a7777777-7777-4777-8777-777777777777',
    email: 'seed-gray@seed.encore.local',
    name: 'Gray',
    displayName: 'Gray',
    easyMs: 155_000,
    hints: 0,
    current: 2,
    max: 11,
  },
  {
    id: 'a8888888-8888-4888-8888-888888888888',
    email: 'seed-harper@seed.encore.local',
    name: 'Harper',
    displayName: 'Harper',
    easyMs: 188_700,
    hints: 4,
    current: 6,
    max: 6,
  },
];

function daysAgoIso(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

async function seed() {
  const postgres = (await import('postgres')).default;
  const client = postgres(url, { max: 1 });

  const today = new Date().toISOString().slice(0, 10);

  await client`
    INSERT INTO daily_index (game_id, date, difficulty, seed)
    VALUES ('stub', ${today}, 'medium', ${`stub:daily:${today}:medium`})
    ON CONFLICT (game_id, date, difficulty) DO NOTHING
  `;

  // Ensure leaderboard tables exist (migration 0007).
  const tables = await client`
    SELECT to_regclass('public.leaderboard_profiles') AS t
  `;
  if (!tables[0]?.t) {
    console.log('[db:seed] leaderboard tables missing — run npm run db:migrate first');
    await client.end();
    process.exit(0);
  }

  for (const p of DEMO) {
    await client`
      INSERT INTO users (id, email, name, email_verified, role, created_at)
      VALUES (${p.id}::uuid, ${p.email}, ${p.name}, true, 'user', now())
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        email = EXCLUDED.email
    `;

    await client`
      INSERT INTO leaderboard_profiles (user_id, display_name, opt_in, opted_at, hidden, updated_at)
      VALUES (${p.id}::uuid, ${p.displayName}, true, now(), false, now())
      ON CONFLICT (user_id) DO UPDATE SET
        display_name = EXCLUDED.display_name,
        opt_in = true,
        opted_at = COALESCE(leaderboard_profiles.opted_at, now()),
        hidden = false,
        updated_at = now()
    `;

    for (const gameId of [
      'stitch',
      'weave',
      'quilt',
      'glyph',
      'glyph-duo',
      'glyph-trio',
      'glyph-quad',
      'glyph-quint',
      'glyph-hex',
      'glyph-sept',
      'glyph-octo',
    ]) {
      const gameBump = gameId === 'weave' ? 8_000 : gameId === 'quilt' ? 5_500 : 0;
      // Today — easy (primary board people open)
      await client`
        INSERT INTO leaderboard_daily
          (game_id, date, difficulty, user_id, elapsed_ms, hints_used, play_id, completed_at)
        VALUES (
          ${gameId},
          ${today}::date,
          'easy',
          ${p.id}::uuid,
          ${p.easyMs + gameBump},
          ${p.hints},
          NULL,
          now() - (${DEMO.indexOf(p)} * interval '90 seconds')
        )
        ON CONFLICT (game_id, date, difficulty, user_id) DO UPDATE SET
          elapsed_ms = EXCLUDED.elapsed_ms,
          hints_used = EXCLUDED.hints_used,
          completed_at = EXCLUDED.completed_at
      `;

      // Today — medium (subset, slower)
      if (DEMO.indexOf(p) < 5) {
        await client`
          INSERT INTO leaderboard_daily
            (game_id, date, difficulty, user_id, elapsed_ms, hints_used, play_id, completed_at)
          VALUES (
            ${gameId},
            ${today}::date,
            'medium',
            ${p.id}::uuid,
            ${Math.round(p.easyMs * 1.35)},
            ${p.hints + 1},
            NULL,
            now() - (${DEMO.indexOf(p)} * interval '2 minutes')
          )
          ON CONFLICT (game_id, date, difficulty, user_id) DO UPDATE SET
            elapsed_ms = EXCLUDED.elapsed_ms,
            hints_used = EXCLUDED.hints_used,
            completed_at = EXCLUDED.completed_at
        `;
      }

      // Prior days this week (week / all-time clear counts)
      for (const ago of [1, 2, 3, 5]) {
        if (DEMO.indexOf(p) % 2 === ago % 2) continue;
        await client`
          INSERT INTO leaderboard_daily
            (game_id, date, difficulty, user_id, elapsed_ms, hints_used, play_id, completed_at)
          VALUES (
            ${gameId},
            ${daysAgoIso(ago)}::date,
            'easy',
            ${p.id}::uuid,
            ${p.easyMs + ago * 3_000},
            ${p.hints},
            NULL,
            ${daysAgoIso(ago)}::timestamptz + interval '12 hours'
          )
          ON CONFLICT (game_id, date, difficulty, user_id) DO UPDATE SET
            elapsed_ms = EXCLUDED.elapsed_ms,
            hints_used = EXCLUDED.hints_used
        `;
      }

      await client`
        INSERT INTO leaderboard_streaks (game_id, user_id, current_streak, max_streak, updated_at)
        VALUES (${gameId}, ${p.id}::uuid, ${p.current}, ${p.max}, now())
        ON CONFLICT (game_id, user_id) DO UPDATE SET
          current_streak = EXCLUDED.current_streak,
          max_streak = EXCLUDED.max_streak,
          updated_at = now()
      `;
    }
  }

  // Catalogue boards — dense seed on early curated puzzles so Prev/Next browsing is populated.
  // Stitch catalogue ids: easy 1–400 = easy-0000…, medium 401–800, hard 801–1000.
  const catTables = await client`
    SELECT to_regclass('public.leaderboard_catalogue') AS t
  `;
  if (catTables[0]?.t) {
    function pad(n) {
      return String(n).padStart(4, '0');
    }
    /** @type {{ gameId: string; version: string; token: string }[]} */
    const catPuzzles = [];
    for (let i = 0; i < 24; i++) {
      catPuzzles.push({
        gameId: 'stitch',
        version: 'stitch-v2',
        token: `stitch-cat-v2-easy-${pad(i)}`,
      });
    }
    for (let i = 0; i < 6; i++) {
      catPuzzles.push({
        gameId: 'stitch',
        version: 'stitch-v2',
        token: `stitch-cat-v2-medium-${pad(i)}`,
      });
    }
    for (let i = 0; i < 3; i++) {
      catPuzzles.push({
        gameId: 'stitch',
        version: 'stitch-v2',
        token: `stitch-cat-v2-hard-${pad(i)}`,
      });
    }
    for (let i = 0; i < 12; i++) {
      catPuzzles.push({
        gameId: 'weave',
        version: 'weave-v1',
        token: `weave-cat-v1-easy-${pad(i)}`,
      });
    }
    for (let i = 0; i < 24; i++) {
      catPuzzles.push({
        gameId: 'quilt',
        version: 'quilt-v1',
        token: `quilt-cat-v1-easy-${pad(i)}`,
      });
    }
    for (let i = 0; i < 6; i++) {
      catPuzzles.push({
        gameId: 'quilt',
        version: 'quilt-v1',
        token: `quilt-cat-v1-medium-${pad(i)}`,
      });
    }
    for (let i = 0; i < 3; i++) {
      catPuzzles.push({
        gameId: 'quilt',
        version: 'quilt-v1',
        token: `quilt-cat-v1-hard-${pad(i)}`,
      });
    }

    /** @type {Map<string, { clears: number; sumMs: number }>} */
    const statsByKey = new Map();

    for (const puzzle of catPuzzles) {
      for (let idx = 0; idx < DEMO.length; idx++) {
        const p = DEMO[idx];
        // Vary times per puzzle so boards look distinct when flipping Prev/Next.
        const puzzleBump = Number.parseInt(puzzle.token.slice(-4), 10) * 900;
        const elapsed =
          p.easyMs +
          puzzleBump +
          idx * 1_100 +
          (puzzle.gameId === 'weave' ? 5_000 : 0) +
          (puzzle.gameId === 'quilt' ? 3_500 : 0) +
          (puzzle.token.includes('medium') ? 12_000 : 0) +
          (puzzle.token.includes('hard') ? 28_000 : 0);
        await client`
          INSERT INTO leaderboard_catalogue
            (game_id, catalog_version, token, user_id, elapsed_ms, hints_used, play_id, completed_at)
          VALUES (
            ${puzzle.gameId},
            ${puzzle.version},
            ${puzzle.token},
            ${p.id}::uuid,
            ${elapsed},
            ${p.hints},
            NULL,
            now() - (${idx} * interval '45 seconds')
          )
          ON CONFLICT (game_id, catalog_version, token, user_id) DO UPDATE SET
            elapsed_ms = EXCLUDED.elapsed_ms,
            hints_used = EXCLUDED.hints_used,
            completed_at = EXCLUDED.completed_at
        `;
        const key = `${puzzle.gameId}|${puzzle.version}|${p.id}`;
        const prev = statsByKey.get(key) ?? { clears: 0, sumMs: 0 };
        prev.clears += 1;
        prev.sumMs += elapsed;
        statsByKey.set(key, prev);
      }
    }

    for (const [key, { clears, sumMs }] of statsByKey) {
      const [gameId, version, userId] = key.split('|');
      await client`
        INSERT INTO leaderboard_catalogue_stats
          (game_id, catalog_version, user_id, clears, best_time_sum_ms, updated_at)
        VALUES (${gameId}, ${version}, ${userId}::uuid, ${clears}, ${sumMs}, now())
        ON CONFLICT (game_id, catalog_version, user_id) DO UPDATE SET
          clears = EXCLUDED.clears,
          best_time_sum_ms = EXCLUDED.best_time_sum_ms,
          updated_at = now()
      `;
    }
    console.log(
      `[db:seed] catalogue: ${catPuzzles.length} puzzles × ${DEMO.length} players (stitch/weave/quilt)`,
    );
  }

  // Friendships among demo players (Aria ↔ Blake accepted; Casey pending to Aria)
  await client`
    INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at)
    VALUES (
      'b1111111-1111-4111-8111-111111111111'::uuid,
      ${DEMO[0].id}::uuid,
      ${DEMO[1].id}::uuid,
      'accepted',
      now(),
      now()
    )
    ON CONFLICT (requester_id, addressee_id) DO UPDATE SET
      status = 'accepted',
      updated_at = now()
  `;
  await client`
    INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at)
    VALUES (
      'b2222222-2222-4222-8222-222222222222'::uuid,
      ${DEMO[2].id}::uuid,
      ${DEMO[0].id}::uuid,
      'pending',
      now(),
      now()
    )
    ON CONFLICT (requester_id, addressee_id) DO UPDATE SET
      status = 'pending',
      updated_at = now()
  `;
  await client`
    INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at)
    VALUES (
      'b3333333-3333-4333-8333-333333333333'::uuid,
      ${DEMO[0].id}::uuid,
      ${DEMO[3].id}::uuid,
      'accepted',
      now(),
      now()
    )
    ON CONFLICT (requester_id, addressee_id) DO UPDATE SET
      status = 'accepted',
      updated_at = now()
  `;

  await client.end();
  console.log(
    `[db:seed] stub daily_index + ${DEMO.length} leaderboard demo players (stitch/weave/quilt)`,
  );
  console.log('[db:seed] Today: /stitch/leaderboard · /weave/leaderboard · /quilt/leaderboard');
  console.log('[db:seed] Catalogue aggregate: /quilt/leaderboard?board=catalogue_stats');
  console.log(
    '[db:seed] Puzzle #1 ranks: /quilt/leaderboard?board=catalogue&token=quilt-cat-v1-easy-0000&catalogVersion=quilt-v1',
  );
  console.log(
    '[db:seed] Or open /quilt/catalogue → Ranks on #1 (Prev/Next through #24 are filled)',
  );
}

seed().catch((err) => {
  console.error('[db:seed] failed:', err);
  process.exit(1);
});
