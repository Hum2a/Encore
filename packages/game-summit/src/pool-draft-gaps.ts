import coverageJson from './mechanics-coverage.json' with { type: 'json' };
import { coverageKey, type CoverageFile } from './compiler/coverage.js';
import { headerObject, parseShowdownText } from './compiler/showdown-text.js';
import { toId } from './ids.js';
import { summitContent } from './registry/content.js';
import { poolHeaderSchema } from './registry/schemas.js';
import { getRuleset } from './registry/ruleset.js';
import { summitText } from './registry/text.js';
import { summitSprites } from './sprites.js';

const COVERAGE = coverageJson as CoverageFile;

export interface PoolDraftGapReport {
  poolId: string;
  draftVersion: number;
  ruleset: string;
  setCount: number;
  frozenVersion: number | null;
  addedSetIds: string[];
  removedSetIds: string[];
  missingText: {
    species: string[];
    abilities: string[];
    items: string[];
    moves: string[];
  };
  missingSprites: string[];
  coverageMissing: string[];
  coveragePending: string[];
  errors: string[];
}

function setIdOf(species: string, explicit?: string): string {
  return explicit ?? toId(species);
}

/**
 * Compare a Showdown pool draft to frozen content and report authoring gaps
 * (text, sprites, mechanics coverage). Does not run TeamValidator.
 */
export function reportPoolDraftGaps(source: string): PoolDraftGapReport {
  const errors: string[] = [];
  let parsed: ReturnType<typeof parseShowdownText>;
  let header: ReturnType<typeof poolHeaderSchema.parse>;
  try {
    parsed = parseShowdownText(source, 'pool-draft.txt');
    header = poolHeaderSchema.parse(headerObject(parsed));
    if (parsed.sets.length < 6) throw new Error('A rotation pool needs at least six sets.');
  } catch (e) {
    return {
      poolId: '?',
      draftVersion: 0,
      ruleset: 'gen3',
      setCount: 0,
      frozenVersion: null,
      addedSetIds: [],
      removedSetIds: [],
      missingText: { species: [], abilities: [], items: [], moves: [] },
      missingSprites: [],
      coverageMissing: [],
      coveragePending: [],
      errors: [e instanceof Error ? e.message : 'Invalid pool draft'],
    };
  }

  const frozen = summitContent.latest('pool', header.id);
  const frozenVersion = frozen?.version ?? null;
  if (frozen && header.version <= frozen.version) {
    errors.push(
      `Pool ${header.id} is frozen through version ${frozen.version}. Use a higher version.`,
    );
  }

  const draftIds = new Set(parsed.sets.map((s) => setIdOf(s.species, s.id)));
  const frozenIds = new Set(frozen?.sets.map((s) => s.id) ?? []);
  const addedSetIds = [...draftIds].filter((id) => !frozenIds.has(id)).sort();
  const removedSetIds = [...frozenIds].filter((id) => !draftIds.has(id)).sort();

  const missingSpecies = new Set<string>();
  const missingAbilities = new Set<string>();
  const missingItems = new Set<string>();
  const missingMoves = new Set<string>();
  const missingSprites = new Set<string>();
  const coverageMissing = new Set<string>();
  const coveragePending = new Set<string>();

  const ruleset = header.ruleset;
  const defaultStyle = getRuleset(ruleset).spriteGen;

  for (const set of parsed.sets) {
    const speciesId = toId(set.species);
    if (!summitText.describe(ruleset, 'species', speciesId)) missingSpecies.add(speciesId);
    const sprite = summitSprites.spriteFor(set.species, { style: defaultStyle });
    if (!sprite.ok) missingSprites.add(speciesId);

    if (set.ability) {
      const abilityId = toId(set.ability);
      if (!summitText.describe(ruleset, 'abilities', abilityId)) missingAbilities.add(abilityId);
      const key = coverageKey('ability', abilityId, ruleset);
      const status = COVERAGE.entries[key];
      if (status === undefined) coverageMissing.add(key);
      else if (status === 'pending') coveragePending.add(key);
    }
    if (set.item) {
      const itemId = toId(set.item);
      if (!summitText.describe(ruleset, 'items', itemId)) missingItems.add(itemId);
      const key = coverageKey('item', itemId, ruleset);
      const status = COVERAGE.entries[key];
      if (status === undefined) coverageMissing.add(key);
      else if (status === 'pending') coveragePending.add(key);
    }
    for (const move of set.moves) {
      const moveId = toId(move);
      if (!summitText.describe(ruleset, 'moves', moveId)) missingMoves.add(moveId);
      const key = coverageKey('move', moveId, ruleset);
      const status = COVERAGE.entries[key];
      if (status === undefined) coverageMissing.add(key);
      else if (status === 'pending') coveragePending.add(key);
    }
  }

  return {
    poolId: header.id,
    draftVersion: header.version,
    ruleset,
    setCount: parsed.sets.length,
    frozenVersion,
    addedSetIds,
    removedSetIds,
    missingText: {
      species: [...missingSpecies].sort(),
      abilities: [...missingAbilities].sort(),
      items: [...missingItems].sort(),
      moves: [...missingMoves].sort(),
    },
    missingSprites: [...missingSprites].sort(),
    coverageMissing: [...coverageMissing].sort(),
    coveragePending: [...coveragePending].sort(),
    errors,
  };
}
