import { Dex, type Species } from '@pkmn/sim';

/** Version identifier for puzzle compatibility */
export const GENERATOR_VERSION = 1;

/**
 * Get all base-form species suitable for daily puzzles.
 * Filters out forms, megas, gmaxes, and non-standard entries.
 */
export function getBaseSpecies(): Species[] {
  const dex = Dex.forGen(9);
  return dex.species.all().filter(
    (s) =>
      s.num > 0 && // Real Pokémon (not CAP or glitches)
      !s.forme && // Base form only
      s.isNonstandard !== 'Past' && // Not past-gen only
      s.isNonstandard !== 'Future' && // Not future-gen
      s.isNonstandard !== 'CAP' && // Not Create-A-Pokémon
      s.isNonstandard !== 'LGPE', // Not Let's Go exclusive
  );
}

/**
 * Get species by ID, supporting both base forms and alternate forms.
 * Alternate form guesses map to their base species.
 */
export function getSpeciesById(id: string): Species | null {
  const dex = Dex.forGen(9);
  const species = dex.species.get(id);
  if (!species.exists) return null;
  return species;
}

/**
 * Normalize species ID to base form for comparison.
 * E.g., "pikachucosplay" -> "pikachu"
 */
export function normalizeToBase(speciesId: string): string {
  const species = getSpeciesById(speciesId);
  if (!species) return speciesId;
  return species.baseSpecies.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Get evolution stage: 0 = base, 1 = stage 1, 2 = stage 2+
 */
export function getEvolutionStage(species: Species): number {
  let stage = 0;
  let current = species;
  const dex = Dex.forGen(9);
  
  while (current.prevo) {
    stage++;
    current = dex.species.get(current.prevo);
    if (!current.exists) break;
  }
  
  return Math.min(stage, 2); // Cap at 2 for display simplicity
}

/**
 * Get all searchable species (base + common forms for autocomplete)
 */
export function getSearchableSpecies(): Array<{ id: string; name: string; num: number }> {
  const dex = Dex.forGen(9);
  const species = dex.species.all().filter(
    (s) =>
      s.num > 0 &&
      s.isNonstandard !== 'CAP' &&
      s.isNonstandard !== 'Past' &&
      s.isNonstandard !== 'Future',
  );
  
  return species.map((s) => ({
    id: s.id,
    name: s.name,
    num: s.num,
  })).sort((a, b) => a.num - b.num);
}
