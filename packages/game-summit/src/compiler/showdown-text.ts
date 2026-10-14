import { STAT_IDS, statFromLabel, statLabel, type StatTable } from '../stat-calc.js';

/**
 * Showdown export text (the teambuilder "Import/Export" format) plus Summit
 * metadata comments:
 *
 *   # id: gen3-classic | ruleset: gen3 | version: 1      <- file header block
 *
 *   # tags: physical, pivot | weight: 2                  <- set metadata
 *   Gyarados @ Leftovers
 *   Ability: Intimidate
 *   ...
 *
 * Lines starting with `##` are free-form notes and are ignored.
 */
export interface ParsedSet {
  /** 1-based line of the `Species @ Item` line. */
  line: number;
  id?: string;
  tags: string[];
  weight: number;
  name?: string;
  species: string;
  gender?: 'M' | 'F';
  item?: string;
  ability?: string;
  level?: number;
  shiny?: boolean;
  happiness?: number;
  teraType?: string;
  evs: Partial<StatTable>;
  ivs: Partial<StatTable>;
  nature?: string;
  moves: string[];
}

export interface ParsedShowdownFile {
  /** Header `key: value` pairs, in source order. */
  header: Array<[key: string, value: string]>;
  sets: ParsedSet[];
}

export class ShowdownParseError extends Error {
  constructor(
    readonly file: string,
    readonly line: number,
    readonly reason: string,
  ) {
    super(`${file}:${line}: ${reason}`);
    this.name = 'ShowdownParseError';
  }
}

const SET_META_KEYS = new Set(['id', 'tags', 'weight']);

function parseMeta(text: string, file: string, line: number): Array<[key: string, value: string]> {
  const pairs: Array<[string, string]> = [];
  for (const part of text.split('|')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const match = /^([a-z][\w-]*)\s*:\s*(.*)$/i.exec(trimmed);
    if (!match) throw new ShowdownParseError(file, line, `Expected "key: value" in "${trimmed}"`);
    pairs.push([match[1]!.toLowerCase(), match[2]!.trim()]);
  }
  return pairs;
}

function parseStatSpread(
  text: string,
  file: string,
  line: number,
  max: number,
): Partial<StatTable> {
  const out: Partial<StatTable> = {};
  for (const part of text.split('/')) {
    const match = /^\s*(\d+)\s+([A-Za-z]+)\s*$/.exec(part);
    const stat = match ? statFromLabel(match[2]!) : null;
    if (!match || !stat)
      throw new ShowdownParseError(file, line, `Bad stat entry "${part.trim()}"`);
    const value = Number(match[1]);
    if (value > max)
      throw new ShowdownParseError(file, line, `${statLabel(stat)} ${value} > ${max}`);
    if (stat in out) throw new ShowdownParseError(file, line, `${statLabel(stat)} listed twice`);
    out[stat] = value;
  }
  return out;
}

function parseFirstLine(raw: string, file: string, line: number) {
  let text = raw.trim();
  let item: string | undefined;
  const at = text.lastIndexOf(' @ ');
  if (at !== -1) {
    item = text.slice(at + 3).trim();
    text = text.slice(0, at).trim();
    if (!item) throw new ShowdownParseError(file, line, 'Empty item after "@"');
  }
  let gender: 'M' | 'F' | undefined;
  const genderMatch = /\s\((M|F)\)$/.exec(text);
  if (genderMatch) {
    gender = genderMatch[1] as 'M' | 'F';
    text = text.slice(0, genderMatch.index).trim();
  }
  let name: string | undefined;
  let species = text;
  const nick = /^(.+?)\s\(([^()]+)\)$/.exec(text);
  if (nick) {
    name = nick[1]!.trim();
    species = nick[2]!.trim();
  }
  if (!species) throw new ShowdownParseError(file, line, 'Missing species');
  return { name, species, gender, item };
}

function parseSetLines(
  lines: Array<{ text: string; line: number }>,
  meta: Array<[string, string]>,
  file: string,
): ParsedSet {
  const first = lines[0]!;
  const head = parseFirstLine(first.text, file, first.line);
  const set: ParsedSet = {
    line: first.line,
    tags: [],
    weight: 1,
    species: head.species,
    evs: {},
    ivs: {},
    moves: [],
  };
  if (head.name !== undefined) set.name = head.name;
  if (head.gender !== undefined) set.gender = head.gender;
  if (head.item !== undefined) set.item = head.item;

  for (const [key, value] of meta) {
    const metaLine = first.line - 1;
    if (!SET_META_KEYS.has(key)) {
      throw new ShowdownParseError(file, metaLine, `Unknown set metadata "${key}"`);
    }
    if (key === 'id') set.id = value;
    if (key === 'tags')
      set.tags = value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    if (key === 'weight') {
      const weight = Number(value);
      if (!Number.isFinite(weight) || weight <= 0) {
        throw new ShowdownParseError(file, metaLine, `Weight must be a positive number`);
      }
      set.weight = weight;
    }
  }

  for (const { text, line } of lines.slice(1)) {
    const trimmed = text.trim();
    const field = /^([A-Za-z ]+):\s*(.*)$/.exec(trimmed);
    if (trimmed.startsWith('- ') || trimmed.startsWith('~ ')) {
      const move = trimmed.slice(2).trim();
      if (!move) throw new ShowdownParseError(file, line, 'Empty move');
      set.moves.push(move);
    } else if (/^[A-Za-z]+ Nature$/.test(trimmed)) {
      set.nature = trimmed.slice(0, -' Nature'.length);
    } else if (field) {
      const value = field[2]!.trim();
      switch (field[1]!.trim().toLowerCase()) {
        case 'ability':
          set.ability = value;
          break;
        case 'level':
          if (!/^\d+$/.test(value))
            throw new ShowdownParseError(file, line, 'Level must be a number');
          set.level = Number(value);
          break;
        case 'shiny':
          set.shiny = /^yes$/i.test(value);
          break;
        case 'happiness':
          if (!/^\d+$/.test(value)) throw new ShowdownParseError(file, line, 'Bad happiness');
          set.happiness = Number(value);
          break;
        case 'tera type':
          set.teraType = value;
          break;
        case 'evs':
          set.evs = parseStatSpread(value, file, line, 255);
          break;
        case 'ivs':
          set.ivs = parseStatSpread(value, file, line, 31);
          break;
        default:
          throw new ShowdownParseError(file, line, `Unsupported line "${trimmed}"`);
      }
    } else {
      throw new ShowdownParseError(file, line, `Unsupported line "${trimmed}"`);
    }
  }
  return set;
}

/** Parse a Showdown export file with optional Summit header and set metadata. */
export function parseShowdownText(text: string, file = '<text>'): ParsedShowdownFile {
  const result: ParsedShowdownFile = { header: [], sets: [] };
  const blocks: Array<Array<{ text: string; line: number }>> = [];
  let current: Array<{ text: string; line: number }> = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (raw.trim() === '') {
      if (current.length) blocks.push(current);
      current = [];
    } else if (!raw.trim().startsWith('##')) {
      current.push({ text: raw, line: index + 1 });
    }
  });
  if (current.length) blocks.push(current);

  for (const block of blocks) {
    const meta: Array<[string, string]> = [];
    let i = 0;
    while (i < block.length && block[i]!.text.trim().startsWith('#')) {
      meta.push(...parseMeta(block[i]!.text.trim().slice(1), file, block[i]!.line));
      i++;
    }
    if (i === block.length) {
      if (result.sets.length > 0) {
        throw new ShowdownParseError(
          file,
          block[0]!.line,
          'Comment block is not attached to a set',
        );
      }
      result.header.push(...meta);
      continue;
    }
    const setLines = block.slice(i);
    const stray = setLines.find((l) => l.text.trim().startsWith('#'));
    if (stray) throw new ShowdownParseError(file, stray.line, 'Comments must come before the set');
    result.sets.push(parseSetLines(setLines, meta, file));
  }
  return result;
}

function formatSpread(spread: Partial<StatTable>): string {
  return STAT_IDS.filter((stat) => spread[stat] !== undefined)
    .map((stat) => `${spread[stat]} ${statLabel(stat)}`)
    .join(' / ');
}

/** Export one set in Showdown order, with its Summit metadata comment. */
export function exportSet(set: ParsedSet): string {
  const lines: string[] = [];
  const meta: string[] = [];
  if (set.id !== undefined) meta.push(`id: ${set.id}`);
  if (set.tags.length) meta.push(`tags: ${set.tags.join(', ')}`);
  if (set.weight !== 1) meta.push(`weight: ${set.weight}`);
  if (meta.length) lines.push(`# ${meta.join(' | ')}`);

  let head = set.name !== undefined ? `${set.name} (${set.species})` : set.species;
  if (set.gender) head += ` (${set.gender})`;
  if (set.item !== undefined) head += ` @ ${set.item}`;
  lines.push(head);
  if (set.ability !== undefined) lines.push(`Ability: ${set.ability}`);
  if (set.level !== undefined) lines.push(`Level: ${set.level}`);
  if (set.shiny) lines.push('Shiny: Yes');
  if (set.happiness !== undefined) lines.push(`Happiness: ${set.happiness}`);
  if (set.teraType !== undefined) lines.push(`Tera Type: ${set.teraType}`);
  if (Object.keys(set.evs).length) lines.push(`EVs: ${formatSpread(set.evs)}`);
  if (set.nature !== undefined) lines.push(`${set.nature} Nature`);
  if (Object.keys(set.ivs).length) lines.push(`IVs: ${formatSpread(set.ivs)}`);
  for (const move of set.moves) lines.push(`- ${move}`);
  return lines.join('\n');
}

/** Export a whole file; `parseShowdownText(exportShowdownText(x))` round-trips. */
export function exportShowdownText(file: ParsedShowdownFile): string {
  const blocks: string[] = [];
  if (file.header.length) {
    blocks.push(`# ${file.header.map(([key, value]) => `${key}: ${value}`).join(' | ')}`);
  }
  for (const set of file.sets) blocks.push(exportSet(set));
  return `${blocks.join('\n\n')}\n`;
}

/** Header as a plain object (later keys win). */
export function headerObject(file: ParsedShowdownFile): Record<string, string> {
  return Object.fromEntries(file.header);
}
