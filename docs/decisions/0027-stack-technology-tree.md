# ADR 0027: Stack technology tree

Date: 2026-10-17. Status: accepted for local implementation.

## Product and scope

Stack is Encore's software ecosystem guessing game. Search for a language, framework,
library, runtime, compiler or developer tool. Each guess reveals the deepest shared
branch with one hidden target. Win with the exact technology within 20 guesses.
Duplicate and unknown guesses do not consume a turn. Hints reveal the next ancestor
and are counted separately. Give up reveals the answer and records a loss.

Daily and archive use the existing UTC `dailySeed` contract. Practice accepts random
tokens, and a finite catalogue contains one puzzle per target. Easy targets familiar
technologies, medium targets common specialist tools, hard targets more niche names.
These are separate target pools; all technologies are valid guesses at every tier.
Language/framework/tool kinds can all be answers. The tree has variable depth.

## Curated relationships

Software does not have a biological taxonomy. Stack uses an original, deliberately
editorial ecosystem map, not a history of influence or an implementation-language
graph. Python's web frameworks sit under Python. Next.js sits under React, which
sits under JavaScript UI libraries. TypeScript-first tools have a TypeScript branch.
JVM languages share an ecosystem group without making Kotlin a child of Java.
GCC, LLVM, Gradle, Docker, editors and other multi-language tools live under shared
developer tools. Their implementation language does not determine their position.

Every entry has a stable id, one parent, a kind, a target band, aliases and an official
reference URL. Official project names are factual plain-text answer labels, authorised
by the product owner's explicit request for Python, Java, C, frameworks and tools.
Use no logos, copied marketing copy or third-party game names for Stack branding.

Technologies may have children and also be answers. A shared branch means the answer
is **that technology or a descendant**, not necessarily a strict descendant. This
wording is essential when guessing Next.js against a React target, for example.
Hints never reveal the answer node itself. A descendant guess can reveal its name as
a shared branch; players must still submit the exact answer to win.

The on-board reference tree exposes the complete edition and official links without
highlighting the target. Aliases preserve meaningful punctuation: C, C++ and C# are
different; F# is distinct from F. Unknown inputs never silently become first matches.

## Determinism, saves and delivery

`packages/game-stack` owns content, search, feedback, generation, reducers, hints,
validation and spoiler-free shares. Apps only adapt these APIs and render them.
`content-v1.ts` is a frozen authored snapshot: entry order, ids, parentage, bands and
aliases must not change after publication. Future expansions need a new content and
generator version, retained v1 decoding and a documented UTC cut-over.

Saved feedback is rebuilt by replaying valid guesses and reconstructing a valid
interleaving of hints. Forged feedback, duplicate guesses, incorrect terminal states,
unsupported versions and incompatible puzzles are rejected. This is save integrity,
not server-side anti-cheat: the answer is present in the client puzzle, as in Kinship.

The game follows Kinship's native search/button/keyboard input precedent. There is no
grid drawing, raw pointer handling, or second path for game actions. All submissions
dispatch the same module actions. Hints and host resets use existing host controls.

No database schema or new external service is needed. Existing generic plays, streaks,
archive, stats, account progress sync and catalogue leaderboards use the `stack` id.
No deployment is included in this implementation.

## Coverage and maintenance

### Kinship presentation parity (2026-10-17)

Stack imports Kinship's existing board stylesheet for its header, circular guess
budget, two-column controls/diagram layout, clue card, history feed, pills, notes,
table, responsive List/Tree panes and accessibility preferences. Stack-specific CSS
only covers its software reference browser and the tree's pointer surface.
The software renderer shows each guess's complete classification path, including
ecosystems, languages and framework/library/tool groups. Shared ancestors merge;
unrevealed answer branches stay hidden. Green shared connections, a dashed mystery
card, zoom and fit retain Kinship's presentation. The camera fits the revealed tree
so classification branches remain visible. Canvas panning uses
`usePointerInput` with animation-frame painting; cards retain native button actions.
Software kinds replace biological ranks, and technology notes use official references.
Recent guesses, optional coaching and a local per-difficulty par use separate Stack
storage keys. No generator, content snapshot, encoded puzzle or saved move changes.

"Complete" means every entry in this edition is searchable, guessable, documented and
catalogued. It cannot mean every software project ever made. The finite release
covers major language ecosystems, frontend/backend, data/ML, native, JVM, .NET,
functional, markup/styling, compilers, package/build/test tools, editors and delivery.
New names and disputed placements require a reviewed future edition, never live API
imports or popularity rankings that would change daily boards.

Validation includes content graph/alias invariants, deterministic golden fixtures,
all-target catalogue round trips, ancestor-answer cases, saved-state tampering,
terminal transitions, keyboard and pointer selection, reload, mobile layout and
accessibility checks. Run `npm run stack:catalogue` to reproduce the v1 catalogue.

Source examples checked during design: [Python applications](https://www.python.org/about/apps/),
[React frameworks](https://react.dev/learn/creating-a-react-app),
[Kotlin interoperability](https://kotlinlang.org/docs/java-interop.html),
[LLVM](https://llvm.org/). Individual entries link directly to their own official references.
