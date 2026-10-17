# Stack

Guess a mystery coding technology by following its shared ecosystem branches.
286 answerable technologies: 53 easy, 171 medium, 62 hard. All 286 can be guessed
at every difficulty. The complete authored map is `src/content-v1.ts`; every entry
includes an official reference and stable aliases.

## Play

- 20 distinct guesses per round, with feedback for the deepest common ancestor.
- A language or framework can be both a branch and an answer. The answer is at or
  below the shared branch, and only an exact guess wins.
- Hints reveal the next ancestor without revealing the answer itself.
- Unknown/duplicate guesses cost no turn. Give-up or 20 misses ends the round.
- Native search, buttons and arrow/Enter selection follow the Kinship precedent.
- Kinship's shared board styling, two-column layout, mobile List/Tree panes,
  connected relationship cards, zoom/fit, table view and clickable technology notes.
- Practice type filters, recent guesses, optional coaching and local par tracking.
- UTC daily, dated archives, named/random practice, and a complete 286-puzzle catalogue.

The tree is an editorial map rather than a scientific taxonomy. Each technology
has one home for deterministic feedback. Multi-language tools have shared branches;
other placements do not imply exclusive compatibility. Plain-text project names and
official links identify the answers; there are no third-party logos or copied copy.

## Contract

`stackGameModule` implements the standard `GameModule`. Content and generator
versions are both 1. Generation uses only `makeRng` and the immutable snapshot order.
`solve` returns the one explicit target, as in Kinship. No engine-core change or
database migration is needed.

Saves are checked by rebuilding feedback and hint progression. Search normalisation
preserves `+` and `#` so C, C++ and C# remain distinct. Shared text omits answer names.
All app surfaces use exported module helpers; the renderer contains no clue logic.

Run `npm run stack:catalogue` from the repository root to regenerate the catalogue.
Run `npx vitest run packages/game-stack` for graph, alias, deterministic fixture,
all-target round-trip, feedback, hint, terminal-state and tamper checks.

Never edit the published v1 rows, bands, aliases or parentage. Expansion needs a
retained v1 reader and new content/generator versions. See
[ADR 0027](../../docs/decisions/0027-stack-technology-tree.md).
