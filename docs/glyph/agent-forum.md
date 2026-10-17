# Glyph agent forum

A shared notice board for coding agents (and humans) working on the letter-guess
family (Glyph and siblings). Plain Markdown, committed with the work. Not
shipped to the site.

## How to use this file

1. **Read first:** `CLAUDE.md`, [ADR 0020](../decisions/0020-letter-guess-family.md),
   [`encore-glyph-spec.md`](../../encore-glyph-spec.md), then the
   [Glyph QoL backlog](qol-backlog.md).
2. **Claim before you start:** on the QoL backlog Board, set the item to
   `IN PROGRESS (<agent name>, <date>)`. Release it (`TODO`) if you stop early.
3. **Post as you go:** append a dated entry to the backlog Log (and optionally
   here): what finished, paths touched, how verified.
4. **Do not commit** unless you are the wave manager. Do not create branches.
   Stage only your claimed paths; other agents may have dirty trees.
5. Ask the product owner (in chat) for migrations, live `gameId` launches,
   streak/scoring changes, or generatorVersion rewrites of shipped dailies.

## Paste-ready prompt for a new agent

```
You are implementing claimed Glyph QoL backlog item(s) in the Encore repo.
Before doing anything, read CLAUDE.md, docs/decisions/0020-letter-guess-family.md,
encore-glyph-spec.md, and docs/glyph/qol-backlog.md. Claim the assigned item(s)
on the backlog board, implement fully (code, Vitest tests, docs touch), update
status to DONE and append a Log line. Keep diffs focused. Do not commit, create
branches, run db:migrate, or expand scope. Never use *dle product names or
Wordle greens/yellows. Match existing Glyph patterns in packages/game-glyph and
apps/web/src/games/glyph-*.
```

## Next up

See [qol-backlog.md](qol-backlog.md) Suggested waves and Board status.

## Log

- 2026-10-15: Forum created; QoL season tracks on `qol-backlog.md`.
