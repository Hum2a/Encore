# Grid-game experience quality pass

Implemented from the 18 October 2026 live audit of Stitch, Quilt, Weave, Lattice,
Polar, Crest, Rung and Needle. Puzzle generation, published versions and solutions
are unchanged.

## Input and navigation

- Phone mode navigation has a separate scrollable row. Header actions cannot
  overlap it. Day countdown, recent games and reduced data sit in a collapsed
  disclosure on grid play screens; Feedback is under More.
- Weave owns letter keys, including H, U and Z. Backspace removes one letter;
  Escape clears the active path. The Hint button requests a hint. Dialogs block
  the underlying board's shortcuts.
- Lattice, Polar and Crest expose focusable cells with coordinates, value,
  editable/given state, selection and conflict information. Arrow keys, Home and
  End navigate. Lattice accepts 1-6, N for notes and Delete/Backspace to erase.
  Polar accepts 1 for ink, 2 for open, 0/Delete/Backspace to clear, and X to flag.
  Crest uses Enter/Space to toggle and Delete/Backspace to clear. Pointer input
  still runs exclusively through usePointerInput.
- Quilt: focus a clue, Enter to begin resizing, arrows to size, Enter to place,
  Escape to cancel. The clue tray supports this same sequence.

## Progress and results

- Daily, ordinary practice and archive screens expose difficulty. Curated
  catalogue puzzles keep their published difficulty. Each difficulty has an
  independent save. Legacy practice/archive saves migrate only into the matching
  difficulty; the other difficulties never adopt or overwrite them.
- Timers pause while a beta game's rules dialog is open. Rules retain keyboard
  focus until dismissed. Optional inline path-game coaches do not pause play.
- The shell owns common Undo and Reset actions for hosted games. Boards retain
  their specific controls and Help. A completed grid cannot be changed by a
  leftover Undo control or shortcut. Next puzzle starts another practice puzzle.
- Selection and ineffective taps no longer produce an unsolicited Undo toast.
- Needle retains its existing wrong-answer policy: rejected choices show a clear
  message without being eliminated. Hints eliminate choices. Help states this
  distinction explicitly; published puzzle behavior is unchanged.
- Grid completion shows the clear time, hints used and daily streak, with a
  primary Next puzzle action when available. Inapplicable guesses/path fields
  and ambiguous duplicate best times are removed. Share opens one result/link
  sheet with spoiler-free summaries for every grid game.

## Discovery and clarity

- An archive board shows its selected ISO date. Puzzle numbers in the catalogue
  open the puzzle; Ranks is the explicit leaderboard destination.
- Mobile layout puts the board ahead of secondary utilities. No page-wide
  horizontal scrolling is allowed at 320, 375, 390 and 430px.
- Weave settings retain volume and actual sound previews, remove the inert Tone
  selector and preview a letter path. Settings links return to the mode and
  puzzle the player left.
- Home introductions describe each game's goal directly alongside the existing
  visual examples. Locked beta rows explain invited access and link to account
  settings instead of showing repeated BETA tape. Membership gates are unchanged.

## Regression coverage

- `beta-grid-accessibility.test.tsx`: reducer-backed keyboard navigation, cell
  state labels, hosted action ownership and rules visibility notifications.
- `quilt-day.test.ts`: standalone and hosted controls, coaching and shade opt-in.
- `host-adapters.test.ts`: invalid Needle feedback, difficulty validation and
  legacy save lookup.
- `grid-quality.spec.ts`: phone navigation at four widths, Weave shortcut
  isolation, and Needle rules timing/answer feedback on mobile and desktop.

These checks complement the required full check, CI and build commands. They do
not replace testing with physical touch devices or actual screen readers.

## Verification record (18 October 2026)

- 43 targeted unit tests passed across the beta grid accessibility, Quilt keyboard
  and chrome, Weave board, and host adapter suites.
- 20 browser regression tests passed on mobile and desktop, including phone
  navigation at four widths, pointer/keyboard edits, rules timing, result locks,
  feedback submission, and independent difficulty restoration after reload.
- The public-game accessibility suite now scans Stitch, Quilt and Weave instead
  of the retired stub. All 12 checks passed. Full-page scans also led to a real
  main-content skip target and moving the guest notice inside the main landmark.
- All 16 RLS tests passed. Type checking, linting (warnings only), changed-file
  formatting, rules/ignore/version drift checks and production builds passed.
- The full aggregate checks are not green: the format check reports hundreds of
  untouched files, and the full coverage run reports 30 failures across 17 test
  files (including unchanged Summit content, Stitch generation fixtures, account
  sync and runtime storage tests). Those suites were not rewritten by this pass.
- The bundle gate also fails: the measured main distribution exceeds 2,200 KB and
  Summit chunks exceed their separate budget. The battle-engine budget passes.
  No budget was raised or bypassed.

Physical-device touch/pen and actual screen-reader sessions remain follow-up QA.
These changes are local implementation work, not a production deployment.
