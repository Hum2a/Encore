/**
 * Custom set builder (v2, section 9 #10): Gen 3 legality data for the
 * sandbox, plus a pure validator that compiles a hand-built set exactly the
 * way the content compiler would. Loaded on demand through
 * `@encore/game-summit/legality` (its own lazy chunk and size budget); never
 * re-exported from the main barrel.
 *
 * Legality is checked per move (learnable in Gen 3 by the species or its
 * pre-evolutions, including event-only moves); event-exclusive combinations
 * are not modelled. Species are those with mirrored Gen 3 sprites.
 */
import LEGALITY from './generated/legality-gen3.json' with { type: 'json' };
import {
  buildCustomSet as buildCustomSetWith,
  customSetProblems as customSetProblemsWith,
  customSetShowdown as customSetShowdownWith,
  legalItems as legalItemsWith,
  legalSpecies as legalSpeciesWith,
  reviewImportedSets as reviewImportedSetsWith,
  type CustomSetInput,
  type CustomSetMeta,
  type ImportedSetReview,
  type LegalityData,
  type LegalSpecies,
} from './legality-check.js';

export type { CustomSetInput, CustomSetMeta, ImportedSetReview, LegalityData, LegalSpecies };
export { EV_TOTAL_LIMIT, legalityGeneration } from './legality-check.js';

export const LEGALITY_GEN3 = LEGALITY as unknown as LegalityData;

/** Every species the builder offers, by name. */
export function legalSpecies(data: LegalityData = LEGALITY_GEN3): LegalSpecies[] {
  return legalSpeciesWith(data);
}

/** Held items the builder offers. */
export function legalItems(
  data: LegalityData = LEGALITY_GEN3,
): Array<{ id: string; name: string }> {
  return legalItemsWith(data);
}

/** Readable problems with a hand-built set (empty when it is legal). */
export function customSetProblems(
  input: CustomSetInput,
  data: LegalityData = LEGALITY_GEN3,
): string[] {
  return customSetProblemsWith(input, data);
}

/**
 * The compiled set for a legal input (throws otherwise). Stats and move data
 * match what the content compiler produces for the same set.
 */
export function buildCustomSet(
  input: CustomSetInput,
  id: string,
  data: LegalityData = LEGALITY_GEN3,
): ReturnType<typeof buildCustomSetWith> {
  return buildCustomSetWith(input, id, data);
}

/** Showdown export for a legal hand-built set. */
export function customSetShowdown(
  input: CustomSetInput,
  data: LegalityData = LEGALITY_GEN3,
  meta: CustomSetMeta = {},
): string {
  return customSetShowdownWith(input, data, meta);
}

/** Parse pasted sets and check them against a ruleset snapshot. */
export function reviewImportedSets(
  text: string,
  data: LegalityData = LEGALITY_GEN3,
): ImportedSetReview[] {
  return reviewImportedSetsWith(text, data);
}
