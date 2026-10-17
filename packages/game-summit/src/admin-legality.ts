/**
 * Staff set builder snapshots: one full dex per ruleset, loaded on demand.
 * The player sandbox keeps using `@encore/game-summit/legality` (Gen 3 sprites only).
 */
import type { RulesetId } from './registry/refs.js';
import type { LegalityData } from './legality-check.js';

export {
  EV_TOTAL_LIMIT,
  customSetProblems,
  customSetShowdown,
  legalItems,
  legalityGeneration,
  legalSpecies,
  reviewImportedSets,
} from './legality-check.js';
export type {
  CustomSetInput,
  CustomSetMeta,
  ImportedSetReview,
  LegalityData,
  LegalSpecies,
} from './legality-check.js';

async function read(mod: Promise<unknown>): Promise<LegalityData> {
  const loaded = await mod;
  if (loaded && typeof loaded === 'object' && 'default' in loaded) {
    const value = (loaded as { default: unknown }).default;
    if (value && typeof value === 'object') return value as LegalityData;
  }
  return loaded as LegalityData;
}

/** Full standard dex for one ruleset. Each ruleset is its own chunk. */
export function loadAdminLegality(ruleset: RulesetId): Promise<LegalityData> {
  switch (ruleset) {
    case 'gen1':
      return read(import('./generated/admin-legality-gen1.json'));
    case 'gen2':
      return read(import('./generated/admin-legality-gen2.json'));
    case 'gen3':
      return read(import('./generated/admin-legality-gen3.json'));
    case 'gen4':
      return read(import('./generated/admin-legality-gen4.json'));
    case 'gen5':
      return read(import('./generated/admin-legality-gen5.json'));
    case 'gen6':
      return read(import('./generated/admin-legality-gen6.json'));
    case 'gen7':
      return read(import('./generated/admin-legality-gen7.json'));
    case 'gen8':
      return read(import('./generated/admin-legality-gen8.json'));
    case 'gen9':
      return read(import('./generated/admin-legality-gen9.json'));
    default: {
      const unknown: never = ruleset;
      throw new Error(`Unknown ruleset: ${String(unknown)}`);
    }
  }
}
