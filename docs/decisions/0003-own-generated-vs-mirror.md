# 3. Own-generated vs mirror

Date: 2026-07-07

## Status

Accepted

## Context

Daily puzzle apps often mirror third-party brands and content. Encore is a portfolio product that must demonstrate original engineering without IP risk.

## Decision

- Own genres (path-fill, rectangle-tiling, word-path), own names (Stitch, Quilt, Weave), own puzzles.
- No third-party puzzle names, logos, colour schemes, or puzzle data.
- Mechanics are public-domain genres; branding and content are original.

## Consequences

- Legal safety and a coherent product identity.
- Game specs confirm final names per title.
- No dependency on external puzzle catalogues.

## Addendum (2026-10-13)

Product-owner exception: official Pokémon names, art and data may be used on encore.casa **for the Summit battle family only**, including its trainer and location challenges. Summit remains Encore's own game name. Its curated pools, daily seeds, wording and presentation are authored by Encore; another battle product's code, copy text, pool data and styling are not reused.

Summit About/Terms must include this notice: "Summit is an unofficial fan game and is not affiliated with, endorsed by, or sponsored by The Pokémon Company, Nintendo, Game Freak, or Creatures." Keep engine and sprite credits visible.

This is a product-owner content exception, not a statement of permission from the rights holders. The original decision and consequences continue to apply to **all other Encore games**. See [ADR 0024](0024-pokemon-battle-family.md) for Summit's architecture and integrity boundaries.

## Addendum (2026-10-14)

**Home category labels.** The product owner approved labelling the home page's category tabs with familiar names: LinkedIn (grid logic), Wordle (letter guess), Metazooa (animal guess) and Pokémon (Summit). The exception covers those plain text tab labels only: no third-party logos, colours, typefaces or other branding, and our games keep their own names, puzzles and copy. Each category uses Encore's own card design.

## Addendum (2026-10-17)

**Metaflora tab.** The product owner approved Metaflora as the plain-text home tab for the plant-guess category. The game itself is Grove: its title, puzzles and copy stay Grove. The exception is the tab label only, with no Metaflora logos, colours or other branding. See [ADR 0026](0026-grove-plant-taxonomy.md).
