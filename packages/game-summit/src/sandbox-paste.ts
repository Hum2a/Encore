/**
 * Showdown team transfer for the local Sandbox. Imports use the same generation snapshots as the
 * set builder, not the simulator or a remote validator, and never change frozen content.
 */
import {
  exportSet,
  parseShowdownText,
  ShowdownParseError,
  type ParsedSet,
} from './compiler/showdown-text.js';
import { toId } from './ids.js';
import { buildCustomSet, resolveImportedSet, type LegalityData } from './legality-check.js';
import type { RulesetId } from './registry/refs.js';
import type { CompiledSet, FrozenPool } from './registry/schemas.js';
import { GB_DEFAULT_EV, GB_DEFAULT_IV, STAT_IDS, type StatTable } from './stat-calc.js';

export { loadRulesetLegality } from './admin-legality.js';

export const MAX_SANDBOX_PASTE_LENGTH = 16_384;

export type SandboxPasteResult =
  { ok: true; sets: CompiledSet[] } | { ok: false; problems: string[] };

/** Parse and validate the whole team, preserving its selection order. Never partially import. */
export function importSandboxPaste(
  text: string,
  data: LegalityData,
  pool?: FrozenPool,
): SandboxPasteResult {
  if (text.length > MAX_SANDBOX_PASTE_LENGTH) {
    return { ok: false, problems: ['Paste one team, with at most six Pokémon.'] };
  }
  const generation = Number(data.ruleset.slice(3));
  let parsed;
  try {
    parsed = parseShowdownText(text);
  } catch (error) {
    const problem =
      error instanceof ShowdownParseError
        ? 'Line ' + error.line + ': ' + error.reason
        : 'Could not read the Showdown paste.';
    return { ok: false, problems: [problem] };
  }
  if (parsed.sets.length < 1 || parsed.sets.length > 6) {
    return { ok: false, problems: ['Paste a Showdown team with one to six Pokémon.'] };
  }
  const declared = parsed.header.find(([key]) => key === 'ruleset')?.[1];
  if (declared !== undefined && declared !== data.ruleset) {
    return {
      ok: false,
      problems: ['This paste specifies a different ruleset. Change the pool and try again.'],
    };
  }

  const sets: CompiledSet[] = [];
  const problems: string[] = [];
  parsed.sets.forEach((set, index) => {
    const label = 'Set ' + String(index + 1) + ' (' + set.species + '): ';
    const resolved = resolveImportedSet(set, data);
    const errors = [...resolved.problems];
    if (set.name !== undefined && (!set.name.trim() || set.name.length > 40)) {
      errors.push('Use a nickname of 1 to 40 characters.');
    }
    if (set.happiness !== undefined && (generation < 2 || set.happiness !== 255)) {
      errors.push('This sandbox only uses default happiness. Remove the Happiness line.');
    }
    if (set.shiny && generation === 1) errors.push('Shiny Pokémon do not exist in Gen 1.');
    if (set.teraType !== undefined) {
      const speciesId = toId(set.species);
      const species = data.species.find(
        (row) => row[0] === speciesId || toId(row[1]) === speciesId,
      );
      if (generation !== 9 || (species && toId(set.teraType) !== toId(species[2][0] ?? ''))) {
        errors.push(
          generation === 9
            ? 'This sandbox does not support changing Tera type. Remove the Tera Type line.'
            : 'Tera types do not exist in Gen ' + String(generation) + '.',
        );
      }
    }
    const id = 'custom-paste-' + String(index + 1);
    if (errors.length || !resolved.input) {
      // A few frozen sets use legitimate transfers or form learnsets absent from the compact
      // snapshot. The offline compiler checked those exact sets with the full engine validator.
      // Recognise only a complete, unmodified match from the selected pool, never an edited set.
      const bare = { ...set, tags: [], weight: 1 };
      delete bare.id;
      const normalized = exportSet(bare);
      const exact =
        pool?.ruleset === data.ruleset &&
        pool.sets.find((candidate) => exportSandboxPaste([candidate], data.ruleset) === normalized);
      if (exact) sets.push({ ...exact, id, tags: ['custom'], weight: 1 });
      else problems.push(...errors.map((error) => label + error));
      return;
    }
    const compiled = buildCustomSet(resolved.input, id, data);
    sets.push({
      ...compiled,
      ...(set.name !== undefined ? { name: set.name } : {}),
      ...(set.gender !== undefined ? { gender: set.gender } : {}),
      ...(set.shiny ? { shiny: true } : {}),
    });
  });
  return problems.length ? { ok: false, problems } : { ok: true, sets };
}

function explicitSpread(stats: StatTable, defaultValue: number): Partial<StatTable> {
  const result: Partial<StatTable> = {};
  for (const stat of STAT_IDS) if (stats[stat] !== defaultValue) result[stat] = stats[stat];
  return result;
}

/** Plain Showdown text, no internal IDs, tags, ruleset headers or provenance. */
export function exportSandboxPaste(sets: readonly CompiledSet[], ruleset: RulesetId): string {
  const early = ruleset === 'gen1' || ruleset === 'gen2';
  return sets
    .map((set) => {
      const formatted: ParsedSet = {
        line: 1,
        tags: [],
        weight: 1,
        species: set.species,
        evs: explicitSpread(set.evs, early ? GB_DEFAULT_EV : 0),
        ivs: explicitSpread(set.ivs, early ? GB_DEFAULT_IV : 31),
        moves: set.moves.map((move) => move.name),
        ...(set.name ? { name: set.name } : {}),
        ...(set.item ? { item: set.item.name } : {}),
        ...(set.gender ? { gender: set.gender } : {}),
        ...(set.level !== 100 ? { level: set.level } : {}),
        ...(set.shiny ? { shiny: true } : {}),
        ...(!early ? { ability: set.ability.name, nature: set.nature } : {}),
      };
      return exportSet(formatted);
    })
    .join('\n\n');
}
