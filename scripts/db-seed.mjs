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

    for (const gameId of ['zip', 'wend']) {
      // Today — easy (primary board people open)
      await client`
        INSERT INTO leaderboard_daily
          (game_id, date, difficulty, user_id, elapsed_ms, hints_used, play_id, completed_at)
        VALUES (
          ${gameId},
          ${today}::date,
          'easy',
          ${p.id}::uuid,
          ${p.easyMs + (gameId === 'wend' ? 8_000 : 0)},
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

  // Catalogue boards (curated tokens only)
  const catTables = await client`
    SELECT to_regclass('public.leaderboard_catalogue') AS t
  `;
  if (catTables[0]?.t) {
    const catTokens = {
      zip: [
        { version: 'zip-v2', token: 'zip-cat-v2-easy-0000' },
        { version: 'zip-v2', token: 'zip-cat-v2-easy-0001' },
        { version: 'zip-v2', token: 'zip-cat-v2-medium-0000' },
      ],
      wend: [
        { version: 'wend-v1', token: 'wend-cat-v1-easy-0000' },
        { version: 'wend-v1', token: 'wend-cat-v1-easy-0001' },
      ],
    };

    for (const p of DEMO) {
      const idx = DEMO.indexOf(p);
      for (const gameId of ['zip', 'wend']) {
        const tokens = catTokens[gameId];
        let clears = 0;
        let sumMs = 0;
        for (let t = 0; t < tokens.length; t++) {
          if (idx + t >= DEMO.length) continue;
          const { version, token } = tokens[t];
          const elapsed = p.easyMs + t * 5_000 + (gameId === 'wend' ? 4_000 : 0);
          clears += 1;
          sumMs += elapsed;
          await client`
            INSERT INTO leaderboard_catalogue
              (game_id, catalog_version, token, user_id, elapsed_ms, hints_used, play_id, completed_at)
            VALUES (
              ${gameId},
              ${version},
              ${token},
              ${p.id}::uuid,
              ${elapsed},
              ${p.hints},
              NULL,
              now() - (${idx} * interval '3 minutes')
            )
            ON CONFLICT (game_id, catalog_version, token, user_id) DO UPDATE SET
              elapsed_ms = EXCLUDED.elapsed_ms,
              hints_used = EXCLUDED.hints_used,
              completed_at = EXCLUDED.completed_at
          `;
        }
        if (clears > 0) {
          const version = gameId === 'wend' ? 'wend-v1' : 'zip-v2';
          await client`
            INSERT INTO leaderboard_catalogue_stats
              (game_id, catalog_version, user_id, clears, best_time_sum_ms, updated_at)
            VALUES (${gameId}, ${version}, ${p.id}::uuid, ${clears}, ${sumMs}, now())
            ON CONFLICT (game_id, catalog_version, user_id) DO UPDATE SET
              clears = EXCLUDED.clears,
              best_time_sum_ms = EXCLUDED.best_time_sum_ms,
              updated_at = now()
          `;
        }
      }
    }
    console.log('[db:seed] catalogue puzzle + aggregate boards seeded');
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
  console.log(`[db:seed] stub daily_index + ${DEMO.length} leaderboard demo players (zip/wend)`);
  console.log('[db:seed] open /zip/leaderboard — Global Today · Easy should show Aria…Harper');
  console.log(
    '[db:seed] catalogue: /zip/leaderboard?board=catalogue_stats and ?board=catalogue&token=zip-cat-v2-easy-0000&catalogVersion=zip-v2',
  );
}

seed().catch((err) => {
  console.error('[db:seed] failed:', err);
  process.exit(1);
});
