# 19. Account progress sync (catalogue + play-state)

Date: 2026-07-24

## Status

Accepted

## Context

Guest progress lived in IndexedDB (catalogue clears + in-progress boards). Sign-in only claimed anon `plays`/`streaks` and merged catalogue against a same-browser `localStorage` backup, so progress did not follow the account across devices.

## Decision

- Persist signed-in catalogue and play-state on Neon (`user_catalogue_progress`, `user_play_states`).
- On auth success: `claimSession` then `POST /v1/account/progress/sync` merges local + server with most-progress rules, then writes IndexedDB.
- Catalogue merge: union tokens; min `bestTimeMs`; earlier `completedAt`; union bonus by token.
- Play-state merge per storage key: higher client `progressScore` wins; tie → newer `updatedAt`.
- Account **Reset catalogue progress** deletes server catalogue rows and clears local catalogue cache only (not play-state, plays, or streaks).
- Account **Sync progress** runs the same merge round-trip on demand (not only after login).

## Consequences

- Guests remain IDB-only until sign-in.
- Legacy localStorage catalogue backups are folded into the first sync then cleared.
- Payload size capped (~256 KiB) per play-state write.
