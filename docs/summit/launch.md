# Summit launch runbook

Phase P6 of the [build plan](../summit-build-plan.md#17-phases-and-checklist). Summit ships behind the `catalog.summit` beta flag, runs as a production beta for about two weeks, then goes public in a separate small change.

## 1. Before deploying

- [ ] Confirm the staging migration journal first. The forum note records migrations through 0019 applied on 2026-10-15; this repo also contains `0020_summit_pool_drafts.sql` and `0021_feedback.sql`. When Humza says go, run `npm run db:migrate:staging` (applies pending migrations and re-applies `policies.sql`), then `npm run test:rls`.
- [ ] Release gates green: `npm run check`, `npm run test:ci`, `npm run build`, `rules:check`, `ignore:check`, `version:sync --check` (pre-existing failures are listed in the build plan's S7-S10 notes).
- [ ] `npm run summit:balance -- --start <today> --days 90 --battles 40 --check` passes, and the daily index covers at least the next 90 days (`docs/summit/balance/daily-index.md`).
- [ ] `npx playwright test e2e/summit-determinism.spec.ts` passes in Chromium, Firefox and WebKit.

## 2. Staging beta smoke (staging.encore.casa, a beta account)

| Flow           | Check                                                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Guest daily    | Hub, the six, Start battle, a full battle to the result sheet; reload mid-battle resumes; the play appears in `/v1/plays` rows   |
| Archive        | `/summit/archive` shows yesterday and earlier; `/summit/d/<today>` is refused; an archive battle never moves the streak          |
| Practice       | Random practice, Practice today's six (`?today=`), a "Summit trials" catalogue puzzle, New practice battle                       |
| Signed-in sync | Start a daily on one device, continue it on another after a sync; a divergent copy shows the reload notice                       |
| Guest claim    | Play as a guest, sign in, the in-progress battle and plays move to the account                                                   |
| Leaderboard    | Opted-in account: Today shows the row, chart and percentile; Season, Streaks and All-time; Friends scope; replay after 00:00 UTC |
| Social card    | `curl -s https://staging.encore.casa/summit` shows the Summit `<title>` and `og:image` (the Worker meta rewrite)                 |
| Two tabs       | The second tab is read-only and takes over when the first closes                                                                 |

## 3. Production beta (about two weeks)

- Deploy with `catalog.summit` still `beta` in `@encore/shared` and `PLAYER_CATALOG`. Grant testers with `auth:grant-beta:prod` (or `BETA_TESTER_EMAILS`).
- `npm run db:migrate:prod` before the deploy.

### Watch list (check daily in `/admin/product`, Neon and Worker logs)

| Signal                   | Source                                                   | Healthy                                  | Act when                                                                |
| ------------------------ | -------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------- |
| Daily win rate           | `battle_daily_stats` (wins / plays)                      | 15-85% on most days                      | 3+ days outside, or far from the balance report: re-tune the index band |
| Score spread             | `battle_daily_stats.score_buckets`                       | Wins and losses both present             | All one bucket for a day                                                |
| Worker errors            | `summit_worker_error` by `code`                          | Rare `engine_crash`, no `timeout` spikes | Any code above 1% of battle starts                                      |
| Stale-chunk reloads      | `summit_worker_error` with `engine_unavailable`          | Only right after deploys                 | Persisting a day after a deploy                                         |
| Unknown protocol         | `battle_unknown_protocol` by `kind`                      | Zero                                     | Any: add wording to the phrasebook and a mechanics fixture              |
| Replay rejects and voids | `summit_replay_rejected` by `code` and `mode`            | Zero outside engine upgrades             | Any `replay_rejected`: investigate tampering or a determinism bug       |
| Engine load              | `summit_engine_loaded.ms` p50 / p95                      | p95 under 1.5 s (prefetched)             | p95 over 2.5 s                                                          |
| Abandonment              | `summit_battle_start` without `summit_battle_end`        | Under 25%                                | Above 40%: look at give-up and error paths                              |
| Rejected results         | API 400s on `/v1/plays` with `battle` (`BattleRejected`) | Zero from real clients                   | Any: client payload bug or tampering                                    |
| Sync divergence          | `summit_replay_rejected` with `sync_divergent`           | Rare                                     | Frequent: review the merge rule and two-device flows                    |
| Leaderboard moderation   | Admin audit `leaderboard.battle.hide`                    | Occasional                               | Spikes: tighten integrity checks (server re-simulation, section 12)     |
| Index coverage           | `daily-index.json` last date                             | 90+ days ahead                           | Under 120 days ahead: run `summit:daily-index` and ship it              |

## 4. Going public

Done (2026-10-15): Summit catalog entries are `live` and `catalog.summit` is `public`. Keep the watch list running for another week after the flip.
