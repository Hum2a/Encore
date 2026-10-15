import { headerObject, parseShowdownText } from './compiler/showdown-text.js';
import { poolHeaderSchema } from './registry/schemas.js';

export { reportPoolDraftGaps } from './pool-draft-gaps.js';

/** Authoring validation only. Publication still requires the offline legality and balance gates. */
export function inspectPoolDraft(text: string) {
  const parsed = parseShowdownText(text, 'pool-draft.txt');
  const header = poolHeaderSchema.parse(headerObject(parsed));
  if (parsed.sets.length < 6) throw new Error('A rotation pool needs at least six sets.');
  const ids = new Set<string>();
  for (const set of parsed.sets) {
    const id = set.id ?? set.species.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (ids.has(id))
      throw new Error(`Duplicate set: ${set.species}. Give alternate sets distinct ids.`);
    ids.add(id);
    if (!set.moves.length || set.moves.length > 4)
      throw new Error(`${set.species} needs one to four moves.`);
  }
  return { ...header, count: parsed.sets.length, species: parsed.sets.map((set) => set.species) };
}

export interface AppendSetMeta {
  id?: string;
  tags?: string[];
  weight?: number;
}

/**
 * Append one Showdown set (with optional Summit metadata comments) to a pool draft.
 * Validates the set alone; the resulting pool still needs `inspectPoolDraft`.
 */
export function appendSetToPoolDraft(
  poolText: string,
  setText: string,
  meta: AppendSetMeta = {},
): string {
  const trimmedSet = setText.trim();
  if (!trimmedSet) throw new Error('Paste a Showdown set to append.');
  const probe = parseShowdownText(
    `# id: probe | ruleset: gen3 | version: 1\n\n${trimmedSet}\n`,
    'append-set.txt',
  );
  if (probe.sets.length !== 1) {
    throw new Error('Paste exactly one Showdown set (Species @ Item … four moves).');
  }
  const set = probe.sets[0]!;
  if (!set.moves.length || set.moves.length > 4) {
    throw new Error(`${set.species} needs one to four moves.`);
  }

  const metaParts: string[] = [];
  const id = meta.id?.trim();
  if (id) metaParts.push(`id: ${id}`);
  if (meta.tags?.length) metaParts.push(`tags: ${meta.tags.join(', ')}`);
  if (meta.weight !== undefined && meta.weight > 0 && meta.weight !== 1) {
    metaParts.push(`weight: ${meta.weight}`);
  }

  const metaLine = metaParts.length > 0 ? `# ${metaParts.join(' | ')}\n` : '';
  const body =
    metaParts.length > 0 && /^#\s*(id|tags|weight)\b/i.test(trimmedSet)
      ? trimmedSet.replace(/^#\s*.+\n/, '')
      : trimmedSet;

  const base = poolText.trimEnd();
  const sep = base ? '\n\n' : '';
  return `${base}${sep}${metaLine}${body.trim()}\n`;
}
