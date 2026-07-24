# `@encore/game-lattice`

Encore **Lattice** — 6×6 digit grid (rows, columns, and 2×3 boxes; digits 1–6). Own IP.

## Status

Beta (`catalog.lattice`). Daily / practice / archive / curated catalogue via the web host.

## Catalogue

```bash
# Default: 400 easy + 400 medium + 200 hard → apps/web/public/catalogues/lattice-v1.json
npm run lattice:catalogue

# Smaller / custom counts
npm run lattice:catalogue -- --easy=10 --medium=10 --hard=5
```

## Grant access

```bash
npm run auth:grant-beta -- you@example.com
# or staging/prod variants; or BETA_TESTER_EMAILS; or admin user beta toggle
```
