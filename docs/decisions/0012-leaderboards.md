# 12. Leaderboards (opt-in global + friends)

Date: 2026-07-24

## Status

Accepted

## Context

Spec §13.5 deferred competitive leaderboards because daily puzzles are deterministic (client-reported times are spoofable). Personal stats and daily streaks already exist. Product wants multi-board rankings (Today time, streaks, week/all-time, **curated catalogue**) with **opt-in global** and **friends** visibility.

## Decision

- Rank **daily mode** (same seed per game/date/difficulty) **and curated catalogue practice** tokens (`stitch-cat-v2-*`, `weave-cat-v1-*`, `quilt-cat-v1-*`).
- **Do not** rank infinite practice UUIDs or post-catalogue bonus seeds.
- Require a **signed-in account** and explicit **`leaderboard_opt_in`** to appear.
- Publish to denormalized tables — do **not** open `plays` for cross-tenant reads:
  - `leaderboard_daily` / `leaderboard_streaks` for daily
  - `leaderboard_catalogue` (per token best time) + `leaderboard_catalogue_stats` (distinct clears + sum of bests)
- Boards: Today, Streaks, Week/All-time (daily), Catalogue aggregate, per-puzzle catalogue deep links.
- Friends via `friendships`; Friends scope = accepted friends ∪ self.
- Anti-cheat: **L1** (account + opt-in, hints, floor time on daily + curated catalogue); **L2** server clock clamp; **L3** admin moderation.
- Public APIs never expose email — only display name + user id.

This amends the v1 non-goal in §13.5 / P8 “optional leaderboards” for the scoped design above.

## Consequences

- Migrations + RLS for ranking/friends/catalogue tables; `plays.hints_used` column.
- `completePlay` upserts daily or catalogue rankings when opted in; opt-out deletes ranking rows.
- Account UI for opt-in + display name; `/leaderboard` UI; catalogue Board links; VictorySheet placement CTA.
