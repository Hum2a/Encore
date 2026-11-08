import snapshot from './species-v1.json' with { type: 'json' };

/** Version identifier for puzzle compatibility */
export const GENERATOR_VERSION = 1;

/**
 * Canonical National Dex size for Gen 1-9 base species (Bulbasaur #1 through
 * Pecharunt #1025). Forms are not extra dex numbers.
 */
export const CANONICAL_DEX_COUNT = 1025;
export const CANONICAL_DEX_FIRST = 1;
export const CANONICAL_DEX_LAST = 1025;

export interface PokeGuessSpecies {
  readonly id: string;
  readonly name: string;
  readonly num: number;
  readonly types: readonly string[];
  readonly color: string;
  readonly gen: number;
  readonly prevo: string;
  readonly forme: string;
  readonly baseSpecies: string;
}

const ALL: readonly PokeGuessSpecies[] = snapshot.species as PokeGuessSpecies[];
const BY_ID = new Map(ALL.map((s) => [s.id, s]));

function isCanonicalBase(species: PokeGuessSpecies): boolean {
  return species.num >= CANONICAL_DEX_FIRST && species.num <= CANONICAL_DEX_LAST && !species.forme;
}

/**
 * Get all base-form species suitable for daily puzzles.
 * Includes ALL canonical Pokémon from National Dex #1-1025.
 * Alternate forms stay in the searchable list as aliases.
 */
export function getBaseSpecies(): PokeGuessSpecies[] {
  return ALL.filter(isCanonicalBase);
}

/**
 * Get species by ID, supporting both base forms and alternate forms.
 * Alternate form guesses map to their base species.
 */
export function getSpeciesById(id: string): PokeGuessSpecies | null {
  const key = id.toLowerCase().replace(/[^a-z0-9]/g, '');
  return BY_ID.get(key) ?? null;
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
export function getEvolutionStage(species: PokeGuessSpecies): number {
  let stage = 0;
  let current: PokeGuessSpecies | null = species;

  while (current?.prevo) {
    stage++;
    current = getSpeciesById(current.prevo);
    if (!current) break;
  }

  return Math.min(stage, 2);
}

/**
 * Get all searchable species (base + forms for autocomplete/aliases)
 */
export function getSearchableSpecies(): Array<{ id: string; name: string; num: number }> {
  return ALL.map((s) => ({
    id: s.id,
    name: s.name,
    num: s.num,
  })).sort((a, b) => a.num - b.num || a.name.localeCompare(b.name));
}
