# @encore/game-pokeguess

Daily Pokémon guessing game using the full National Dex from `@pkmn/sim`.

## Mechanics

- **Daily puzzle:** One base-form Pokémon per day (deterministic seed)
- **Progressive hints:** Generation, Type(s), Color, Evolution stage after each guess
- **Searchable guess:** Autocomplete from canonical species plus form aliases
- **Win state:** Find the correct Pokémon
- **Share:** Match marks without naming the answer

## Data Source

Uses a frozen National Dex snapshot built from `@pkmn/sim` 0.10.11:

- Species list: 1025 canonical base forms, National Dex #1 Bulbasaur through #1025 Pecharunt
- Types, generation, color, evolution data
- Form aliases (Alolan, Galarian, and other battle forms map to the base species)

Competitive format flags such as `Past` and `LGPE` are **not** used to exclude species. Only CAP (fan-made) entries are excluded. Coverage tests compare the snapshot to Dex so missing numbers fail CI.

## Forms

Daily targets are **base forms only**. Players may guess regional or battle forms; those count as the base species.
