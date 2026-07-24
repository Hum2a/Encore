# 12. Leaderboards (opt-in global + friends)

Date: 2026-07-24

## Status

Accepted

## Context

Spec §13.5 deferred competitive leaderboards because daily puzzles are deterministic (client-reported times are spoofable). Personal stats and daily streaks already exist. Product now wants multi-board rankings (Today time, streaks, week/all-time) with **opt-in global** and **friends** visibility.

## Decision

- Rank **daily mode only** (same seed per game/date/difficulty). Practice never ranks.
- Require a **signed-in account** and explicit **`leaderboard_opt_in`** to appear.
- Publish to denormalized tables (`leaderboard_profiles`, `leaderboard_daily`, `leaderboard_streaks`) — do **not** open `plays` for cross-tenant reads.
- Boards: Today (best `elapsed_ms`), Streaks (current/max), Week/All-time (daily clear counts; optional best time as secondary).
- Friends via `friendships` (pending/accepted/blocked); Friends scope = accepted friends ∪ self.
- Anti-cheat phases: **L1** (account + opt-in, persist hints, floor time, best-of-day upsert) at launch; **L2** server clock clamp; **L3** admin moderation / verification.
- Public APIs never expose email — only display name + user id.

This amends the v1 non-goal in §13.5 / P8 “optional leaderboards” for the scoped design above.

## Consequences

- New migration + RLS for ranking/friends tables; `plays.hints_used` column.
- `completePlay` upserts rankings when opted in; opt-out hides/deletes ranking rows.
- Account UI for opt-in + display name; `/leaderboard` UI; VictorySheet placement CTA.
- Share/admin surfaces can deepen later without changing the write model.
