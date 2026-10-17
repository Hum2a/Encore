# Summit specs

Design notes only. Official journals stay append-only: no restart, reroll, or undo on an official attempt. Restored journals are re-simulated and hash-checked; `replay_rejected` / `version_mismatch` void the attempt with a notice, no result, and no streak change. A voided official attempt cannot be replayed. The player never receives the foe's full sets, moves, or items on an official attempt. `packages/battle-engine` runtime code does not call `Math.random` or `Date.now`. Team, battle, and AI seeds come from `makeRng` forks. Simulator `|t:|` timestamp lines are stripped before hashing.

## SU35 - Showdown paste beyond the current sandbox

Sandbox practice can already accept a team written as export text for the generation the sandbox is pinned to. This note is the later step: paste for other generations the content schedule already allows (the gen1 through gen9 rulesets), each checked against that generation's legality. The fantasy is building a practice team in the same text a player already keeps in a notes file, then fighting in practice only.

The text format is the familiar export blocks (species, item, ability, nature, moves). Encore wording stays on the button and the error strings ("Could not read this team"). We do not ship another product's teambuilder UI, and we do not imply affiliation. Credits for the engine stay on Summit About.

Parsing is deterministic: the same text and the same pinned legality snapshot either accept the same team or reject it with the same reason. Paste never writes an official daily, an official six, or a battle seed. Official battles keep the fair-day six from `(date, challenge, pinned versions)`.

Do not enable paste on official attempts. Do not accept a generation the pinned legality file does not cover. Do not put the simulator in the default API Worker bundle. Do not log the pasted text in analytics.

## SU36 - bundled music track

A single battle track may play under a battle, off by default, with a mute that sticks. The fantasy is a quiet stage, not a soundtrack library. Rights are written down before any file is added: who wrote it, what licence, what we may ship, and where the credit line goes (Summit About, next to the engine and sprite credits).

The track is original or explicitly licensed for Encore. It is not a game rip, a fan arrangement of a game theme, or a third-party battle product's sting. "Not affiliated" stays on About.

Playback does not touch seeds, logs, or result hashes. Sound on or off, the journal and the `logHash` match. Reduced motion does not remove the track by itself; mute does. If the file is missing, the battle proceeds in silence.

Do not add the asset in this pass. Do not bundle a track whose rights note is still "TBD". Do not stream from a third-party host. Do not overlap the track with the result-sheet voice line (see the existing sting rule).

## SU37 - easy and hard tier notes, no level change

Easy and hard already share the medium daily's six and its team, battle, and AI seeds. Easy uses a gentler trainer policy. Hard uses a stricter one. This note is player-facing copy that says so: what the tier changes (how the trainer chooses) and what it does not change (the six, the levels, the seed). The fantasy is picking a difficulty with open eyes.

Wording is ours: "easier decisions" and "tighter decisions", not a commercial ladder name. The note sits on the tier control and on the rules card. It does not reveal the foe's sets.

The note is display copy. It is not an input to generation. Turning the note on does not change levels, seeds, or the journal. Hard's level changes, if any, stay a separate scheduled content decision; this row explicitly adds none. Tiers keep separate dailies, streaks, and boards.

Do not retune AI weights, levels, or pools under this row. Do not show full foe sets in the note. Do not let the player switch tier mid official attempt.

## SU38 - Pair exhibition

Pair is a later doubles exhibition: two active Pokémon on each side, Encore wording ("your pair", "their pair"), practice or a clearly marked exhibition slot. The fantasy is one exhibition day where positioning and double targets matter, then back to singles for the ordinary daily.

Copy does not use a commercial doubles circuit name, a video-game mode title, or another battle product's UI labels. The "not affiliated" line still applies. Species names stay inside the Summit exception; the mode name and sentences are ours.

When it ships, it is a new content version with a UTC cut-over. Published pool, trainer, and challenge snapshots stay frozen; Pair appends a version and leaves old singles snapshots in place for archive dates. The exhibition six, battle seed, and AI seed still come from `makeRng` forks. Official journals for that version stay append-only. No full foe sets on an official Pair attempt.

Do not build the format, the AI, or the content version here. Do not rewrite current singles challenges into doubles. Do not use `Math.random` for target choice or speed ties.
