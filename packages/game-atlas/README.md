# @encore/game-atlas

Encore's daily country proximity game. Guess the mystery country; each miss is coloured by border-to-border distance on an orthographic globe. Unlimited guesses; score is guess count.

## Data

- `src/data/countries-v1.json` - curated names, aliases, continents, centroids
- `src/data/distances-v1.json` - pinned pairwise distances (km)
- `apps/web/public/atlas/countries-50m-v1.json` - display TopoJSON (lazy-fetched)

Geometry from Natural Earth Admin 0 via world-atlas@2.0.2 (public domain). Rebuild:

```bash
npm run data -w @encore/game-atlas -- --force
```

v1 outputs are immutable; pass `--force` only when intentionally regenerating, then bump catalogue/generator versions.

## Catalogue

```bash
npm run atlas:catalogue
```

## Attribution

Natural Earth vector data is public domain. Atlas names, aliases and presentation are Encore originals. Not affiliated with Globle or any other geography game.
