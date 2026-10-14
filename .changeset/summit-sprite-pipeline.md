---
'@encore/game-summit': minor
'@encore/web': patch
---

Add the Summit sprite pipeline: `summit:assets` mirrors Gen 3 Pokémon (front, back, shiny), trainer, item, type and category sprites from Pokémon Showdown with a gen3, gen5, dex and PokeAPI fallback chain, retries and only-missing downloads, and writes a sha256 sprite manifest. Adds the `spriteFor` resolver with typed misses, About/Terms credits, a content-compiler gate for default-style sprites, and immutable caching for `/summit/sprites/*`.
