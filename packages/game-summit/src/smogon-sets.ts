/**
 * Smogon analysis sets, mapped to Showdown export text.
 * The staff API fetches the dump; this module does not.
 */
import { exportSet, type ParsedSet } from './compiler/showdown-text.js';
import { toId } from './ids.js';
import { RULESET_IDS, type RulesetId } from './registry/refs.js';
import { STAT_IDS, type StatId, type StatTable } from './stat-calc.js';

const TIERS = [
  ['ou', 'OU'],
  ['uu', 'UU'],
  ['ru', 'RU'],
  ['nu', 'NU'],
  ['ubers', 'Ubers'],
  ['lc', 'LC'],
  ['doublesou', 'Doubles OU'],
] as const;

/** Formats the staff builder can request for one ruleset. Doubles start in Gen 3. */
export function smogonFormats(ruleset: RulesetId): Array<{ id: string; label: string }> {
  const generation = Number(ruleset.slice(3));
  return TIERS.filter(([tier]) => tier !== 'doublesou' || generation >= 3).map(([tier, label]) => ({
    id: `${ruleset}${tier}`,
    label,
  }));
}

export function isSmogonFormat(format: string): boolean {
  return RULESET_IDS.some((id) => smogonFormats(id).some((entry) => entry.id === format));
}

export function smogonFormatGeneration(format: string): number | null {
  if (!isSmogonFormat(format)) return null;
  return Number(format.slice(3, 4));
}

export interface SmogonNamedSet {
  name: string;
  showdown: string;
}

interface RawSmogonSet {
  ability?: unknown;
  item?: unknown;
  nature?: unknown;
  level?: unknown;
  teraType?: unknown;
  teratypes?: unknown;
  evs?: unknown;
  ivs?: unknown;
  moves?: unknown;
}

function spread(raw: unknown, keepZero: boolean): Partial<StatTable> {
  if (!raw || typeof raw !== 'object') return {};
  const source = raw as Record<string, unknown>;
  const out: Partial<StatTable> = {};
  for (const stat of STAT_IDS) {
    const value = source[stat];
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    if (!keepZero && value <= 0) continue;
    out[stat as StatId] = value;
  }
  return out;
}

function firstString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (!Array.isArray(value)) return undefined;
  for (const entry of value) {
    const found = firstString(entry);
    if (found) return found;
  }
  return undefined;
}

function moveList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const moves: string[] = [];
  for (const slot of raw) {
    const move = firstString(slot);
    if (move) moves.push(move);
    if (moves.length === 4) break;
  }
  return moves;
}

function smogonSetToShowdown(
  speciesName: string,
  raw: RawSmogonSet,
  generation: number,
): string | null {
  const moves = moveList(raw.moves);
  if (!moves.length) return null;
  const parsed: ParsedSet = {
    line: 1,
    tags: [],
    weight: 1,
    species: speciesName,
    evs: spread(raw.evs, false),
    ivs: spread(raw.ivs, true),
    moves,
  };
  const item = firstString(raw.item);
  const ability = firstString(raw.ability);
  const nature = firstString(raw.nature);
  const tera = firstString(raw.teraType) ?? firstString(raw.teratypes);
  if (item) parsed.item = item;
  if (generation >= 3 && ability) parsed.ability = ability;
  if (generation >= 3 && nature) parsed.nature = nature;
  if (typeof raw.level === 'number' && raw.level > 0 && raw.level !== 100) parsed.level = raw.level;
  if (generation >= 9 && tera) parsed.teraType = tera;
  return exportSet(parsed);
}

/**
 * Named analysis sets for one species. Species keys match by Showdown id
 * (`Pikachu` and `pikachu` are the same). An unknown species is an empty list.
 */
export function smogonSetsForSpecies(
  dump: unknown,
  species: string,
  generation: number,
): SmogonNamedSet[] {
  if (!dump || typeof dump !== 'object') throw new Error('Smogon dump was not an object.');
  const want = toId(species);
  if (!want) return [];
  const hit = Object.entries(dump as Record<string, unknown>).find(([key]) => toId(key) === want);
  if (!hit) return [];
  const [speciesName, sets] = hit;
  if (!sets || typeof sets !== 'object') return [];
  const out: SmogonNamedSet[] = [];
  for (const [name, raw] of Object.entries(sets as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') continue;
    const showdown = smogonSetToShowdown(speciesName, raw as RawSmogonSet, generation);
    if (showdown) out.push({ name, showdown });
  }
  return out;
}
