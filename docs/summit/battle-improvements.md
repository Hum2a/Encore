# Battle experience and content expansion

The battle catalogue at `/summit/battles` browses every released challenge by trainer, location, generation and challenge type. It complements the numbered practice catalogue and does not change its tokens or saved progress. Cards show whether a challenge is available today or its next available date. The existing beta preview makes challenges playable daily before their first scheduled date.

Stat panels use the message queue's current view, so changes appear with their battle messages and clear on switches. Positive and negative stages use signed numbers as well as colour. Multipliers describe the stage effect before status, items, abilities and rounding. Generation 1 and 2 use their own stage tables.

Team counts, stat changes, move details, opponent previews, speed checks, coach advice, other challenges, badges and battle logs can be collapsed. Move selection, forced switches, warnings and result notices remain directly available.

Battle music is the bundled CC0 loop in `apps/web/public/sounds/` (Nostromo, credited on Summit About). It is off until the player turns it on in Summit settings, then plays quietly only while a battle is in progress and the tab is visible. It pauses when the battle ends, the player leaves, or the tab is hidden, and resumes from the same point when those conditions are true again. It does not start before a gesture. Effects use the same sound pack. The production content security policy still allows same-origin media through `media-src 'self'`.

## First content expansion

The new `gen3-expanded@1` pool adds 13 previously trainer-only species to the existing 36-species rotation. The original pool and every existing challenge remain pinned and unchanged. New challenges start at the UTC boundary on 2026-11-16:

- Karen's Favourites: a new Johto trainer, with a balanced random six under Gen 3 rules.
- Wallace's Rain Dance: rain from the opening turn.
- Steven's Draft: pick six from nine before facing Steven.

The catalogue distinguishes battle ruleset generation from a trainer's home region. Karen represents Johto but her first challenge uses Gen 3 rules.

## World Tour

The separate `gen9-world-tour@1` rotation has 33 curated sets, with at least one species introduced in each of Generations 1-9. It includes familiar starters and partners such as Charizard, Tyranitar, Gardevoir, Lucario, Haxorus, Greninja, Decidueye, Dragapult and Meowscarada. Five new exhibitions begin on 2026-11-16 UTC: Iris, Diantha, Professor Kukui, Leon and Nemona. Leon uses a nine-Pokemon draft; the others use balanced random teams. These are Encore exhibition teams, not reproductions of a particular cartridge battle. Modern battles use Gen 9 singles without adding Mega Evolution, Z-Move, Dynamax or Terastallization controls. Earlier-generation challenges keep their original rules.

The catalogue can filter trainer region separately from battle ruleset and challenge type. Region coverage includes Kanto through Paldea. Generation labels refer to the ruleset, not the introduction date of every Pokemon on a team.

Every move, ability and item used by the modern pool has a pinned Gen 9 mechanics fixture. Existing behavioural assertions are re-run under Gen 9, with changed expectations where mechanics differ. The static Gen 6-9 chart is checked against every type matchup in the pinned full simulator. Each exhibition receives an initial seven-day offline balance index, using 40 competent-bot battles per candidate. Extend this window with the normal release workflow.

## Shared admin authoring

Staff can paste a complete Showdown pool in `/admin/summit`, check its structure, export it, save an immutable shared source and submit it to the content review queue. Changes become another saved draft. The API rejects versions already frozen in the deployed content and rechecks before first submission. Submission is idempotent. List responses contain summaries; full source loads separately. Sources and notes have size limits and are never copied into audit metadata.

Migration `0020_summit_pool_drafts` stores sources separately from playable content. The table has ENABLE and FORCE RLS, no play-role grants, and an owner-service policy. Staff routes use the existing admin gate and write creation/submission audit events in the same transaction. Drafts contain no account progress and no simulator enters the API bundle.

Review submission is deliberately not direct publication. To release a reviewed draft:

1. Load its source from the shared list and export it. Add it to `content/pools` under the matching id with a new version, retaining all older generated snapshots.
2. Author a new challenge or append a new challenge version referencing that exact pool version. Use a future UTC schedule boundary.
3. Add descriptions and mechanics fixtures for new content, mirror artwork, and run the full content compiler. Never bypass the legality or coverage gates.
4. Run the offline daily-index workflow for each affected challenge, inspect the balance report, run repository checks and deploy the frozen release together.

Admin drafts cannot bypass this process or replace a running official attempt. The battle loop is the licensed file above, not a player-supplied track.

## Snapshot delivery

Production builds share identical trainer sets with an already emitted pool snapshot. A transport reference includes the pool's content hash and ordered set ids; the loader restores the exact frozen trainer shape before the registry sees it. Tests prove byte-identical round trips and reject mismatched pools. Historical plain JSON still loads. The `summit-data-v2-` asset prefix prevents changed transport from reusing an old payload URL. All transport assets remain counted in the existing Summit aggregate budget.

## Local validation

On Node 26, run coverage with `NODE_OPTIONS=--no-experimental-webstorage` so jsdom supplies browser storage. The local run used `npm run coverage -- --testTimeout 30000 --maxWorkers 2`: 164 files passed, with 1,340 tests passed and four skipped. The longer timeout accommodates the existing Stitch generation properties under coverage.

The Summit browser checks cover catalogue filters, the beta gate, collapsible move details, accessibility and the bundled battle track being off by default. All 126 existing Summit visual cases were captured across three skins and two viewport sizes. The dedicated RLS check passed all 16 tests. The first three Gen 3 additions have 14 opening daily battles pinned each; the five World Tour exhibitions have seven each, using 40 simulated battles per candidate.

The repository-wide aggregate remains blocked by existing formatting drift in unrelated files and by the existing accessibility suite's stub-board fixture failing to render in this local setup. These do not affect the dedicated Summit checks.
