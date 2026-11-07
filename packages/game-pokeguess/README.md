# @encore/game-pokeguess

Daily Pokémon guessing game using the full Pokédex from `@pkmn/sim`.

## Mechanics

- **Daily puzzle:** One base-form Pokémon per day (deterministic seed)
- **Progressive hints:** Generation, Type(s), Color, Evolution stage revealed after guesses
- **Searchable guess:** Autocomplete from 733 base species
- **Win state:** Find the correct Pokémon
- **Share:** Result card without spoiling the answer

## Data Source

Uses `@pkmn/sim` 0.10.11 (Pokémon Showdown fork) for:
- Species list (1025 base forms = complete National Dex #1-1025)
- Types, generation, color, evolution data from Showdown data
- Proper name handling and form aliases

## Forms Handling

Daily targets use **base forms only**:
- ✅ Bulbasaur, Charizard, Pikachu
- ❌ Venusaur-Mega, Pikachu-Cosplay, Charizard-Gmax

Players can still guess alternate forms as aliases to base species.
