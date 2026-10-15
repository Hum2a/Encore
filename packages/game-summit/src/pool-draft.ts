import { headerObject, parseShowdownText } from './compiler/showdown-text.js';
import { poolHeaderSchema } from './registry/schemas.js';

/** Authoring validation only. Publication still requires the offline legality and balance gates. */
export function inspectPoolDraft(text: string) {
  const parsed = parseShowdownText(text, 'pool-draft.txt');
  const header = poolHeaderSchema.parse(headerObject(parsed));
  if (parsed.sets.length < 6) throw new Error('A rotation pool needs at least six sets.');
  const ids = new Set<string>();
  for (const set of parsed.sets) {
    const id = set.id ?? set.species.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (ids.has(id))
      throw new Error(`Duplicate set: ${set.species}. Give alternate sets distinct ids.`);
    ids.add(id);
    if (!set.moves.length || set.moves.length > 4)
      throw new Error(`${set.species} needs one to four moves.`);
  }
  return { ...header, count: parsed.sets.length, species: parsed.sets.map((set) => set.species) };
}
