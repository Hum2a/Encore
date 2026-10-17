# Style and ops specs

Design notes only. No token edits, no admin pages, and no mail sends ship with these rows.

## SY18 - paper, ink, accent style guide

A single page under `docs/` records the visual language: paper (`--encore-surface` and the elevated surface), ink (`--encore-ink`), and one accent (`--encore-accent` and its hover). It shows type (Fraunces for display, Source Sans 3 for UI), pill radius, the focus ring, and the sheet. The fantasy for a contributor is opening one page and matching the board they are styling.

The page lives in the repo docs. It is not a marketing site, a public brand portal, or a second design system. Examples use Encore puzzle words. They do not use third-party puzzle names, logos, or palettes.

The guide documents tokens that already exist. It does not change seeds, catalogues, or contrast by being published. Screenshot crops, if any, are static files with no runtime fetch.

Do not create a new web route for the guide in this pass. Do not add a third typeface. Do not introduce a cream-and-terracotta example "for warmth."

## SY19 - per-game accent hue

Each game may tint its accent inside the existing contrast range: ink text on paper, and accent text or fills that still meet the contrast bar we document on the SY18 page. Stitch, Quilt, Weave, the beta grids, Glyph, Kinship, Atlas, and Summit can be told apart in the shell without leaving the token system. The fantasy is knowing which daily you opened from the colour of the primary pill.

Hues are Encore tokens, not a famous puzzle's greens, yellows, or stage colours. Summit type colours stay the battle UI's existing type chips; this row is the shell accent only.

Accent is paint. `generate`, word lists, sixes, and hashes ignore it. A hue change does not bump `generatorVersion`. Reduced motion and high contrast still have a non-hue signal (icon or word) where AX04 already requires one.

Do not ship a free colour picker. Do not set a hue that fails the documented contrast pair. Do not encode game identity only in colour.

## AX11 - screen-reader script

One written script per family: grid (use Stitch as the sample), letter (Glyph), kinship (Kinship), geography (Atlas), battle (Summit). A person follows the script on one daily: open, move, mistake, undo where the game allows it, finish or lose, read the result sheet. The fantasy is a checklist a staff member can run with a screen reader before a release.

The script uses our control names and our rules words. It does not quote another product's tutorial.

The script is a manual doc. Running it must not change puzzles. Official Summit attempts stay append-only, so the Summit script uses a practice battle when it needs to retract a choice. Grid undo in the script follows the game's real undo rules.

Do not automate the script in this pass. Do not add a second input path for the sake of the test. Do not include full foe sets in the Summit script.

## AX12 - captions if a battle track is bundled

If SU36's track ever ships, a caption file ships with it: a short text track of the musical events a player might need (loop start, sting, silence), plus a visible "sound is on" state that is text, not only an icon. The fantasy is knowing why the stage is noisy when you cannot hear it.

Captions are ours, timed to our file. They are not lyrics from a game soundtrack. Rights for the caption text follow the SU36 rights note.

Captions do not affect battle seeds, journals, or hashes. Missing captions mean the mute control and the existing battle log still work; they do not block the battle.

Do not write the caption file until a track is approved. Do not autoplay the track to "test" captions on an official attempt.

## DL10 - yearly local recap

After the monthly Summit wrap (local stats, no new scoring) exists, a yearly card can sum local play across games: days played, families touched, Summit record if present. The fantasy is a private year in review that never leaves the browser unless the player already syncs account progress.

Numbers come from local saves and, when signed in, the progress the account already stores. There is no new score and no server-side year job in this note. The card does not change streaks.

Recap math is a fold over stored results. It does not call `generate` and does not use `Date.now` inside a generator. Display order is by game id, stable, not by a random shuffle.

Do not build the card before the monthly Summit wrap is real. Do not add a public year leaderboard. Do not email the recap from this row.

## AD19 - what changed in content this week

Staff get a page that lists content versions cut over in the current ISO week: Summit pool, trainer, and challenge versions, catalogue ids, generator versions, and Glyph or geography list pins if those changed. The fantasy is answering "what shipped?" without reading commit history.

The page is staff-only (`admin` / `developer`), audit-friendly, and written in our ids. It does not publish foe sets, word-list secrets, or player data. Player-facing whats-new stays the existing static list.

The page reads immutable version metadata. It does not write puzzles or bump versions. Two staff sessions see the same week for the same UTC range.

Do not build the page in this pass. Do not let it edit a frozen snapshot. Do not expose it on the public site.

## AD20 - alert email digest preview

Admin can open the analytics alert digest with sample rows and the same template the cron would send. The fantasy is reading the Monday mail before anyone else does. Send stays on the cron. The preview button does not call Resend.

Preview data is fixture or already-aggregated staff analytics, with no `ip_raw`, no passwords, and no magic-link URLs. Staff events stay tagged `is_staff` as they are today.

The preview does not ingest events and does not change alert state. A preview at 09:00 and a cron send at the scheduled time can differ if new events arrived; the preview is labelled with the time it was rendered.

Do not add a "send now" control in this spec. Do not log the rendered HTML with secrets. Do not point the from-address at anything but the existing `@encore.casa` traffic or alerts sender when a real send eventually runs.
