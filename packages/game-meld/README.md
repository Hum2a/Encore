# `@encore/game-meld`

Encore **Meld** - drag a numbered tile onto an equal orthogonal neighbour to combine
them, then keep merging until a single tile remains. Own IP.

Wildcards are tiles marked `+2`, `+4` or `x2`. A wildcard merges with any number:
`+k` adds `k`, `x2` doubles. Two wildcards never merge.

## Status

Public. `catalog.meld` is no longer a gate.

## Notes

- Solvability is guaranteed by reverse-split construction: every puzzle is built by
  splitting a single root tile, so the recorded merge order is always a valid finish.
- Number-merge boards are commutative, so a puzzle accepts every valid completion
  instead of a single unique one. See ADR `0028-meld-number-merge`.

## Catalogue

```bash
npm run meld:catalogue
```
