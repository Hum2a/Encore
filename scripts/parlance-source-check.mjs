import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { LANGUAGES, PARLANCE_NODES } from '@encore/game-parlance';

// Verify the adapted tree against the actual pinned source, including compressed edges.
function csv(text) {
  const rows = [];
  let row = [],
    value = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (char === ',' || char === '\n')) {
      row.push(value.replace(/\r$/, ''));
      value = '';
      if (char === '\n') {
        rows.push(row);
        row = [];
      }
    } else value += char;
  }
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  const header = rows.shift();
  return rows.map((cells) => Object.fromEntries(header.map((key, i) => [key, cells[i] ?? ''])));
}

const source = JSON.parse(await readFile('packages/game-parlance/data/sources-v1.json', 'utf8'));
const selection = JSON.parse(
  await readFile('packages/game-parlance/data/selection-v1.json', 'utf8'),
);
const tables = {};
for (const name of ['languages', 'values']) {
  const response = await fetch(
    `https://raw.githubusercontent.com/glottolog/glottolog-cldf/v5.2/cldf/${name}.csv`,
  );
  if (!response.ok) throw new Error(`Cannot retrieve pinned ${name}`);
  const text = await response.text();
  if (createHash('sha256').update(text).digest('hex') !== source.sha256[name])
    throw new Error(`Pinned ${name} bytes changed`);
  tables[name] = csv(text);
}
const upstream = new Map(tables.languages.map((row) => [row.ID, row]));
const paths = new Map(
  tables.values
    .filter((row) => row.Parameter_ID === 'classification')
    .map((row) => [row.Language_ID, row.Value]),
);
const categories = new Map(
  tables.values
    .filter((row) => row.Parameter_ID === 'category')
    .map((row) => [row.Language_ID, row.Value]),
);
if (selection.length !== LANGUAGES.length) throw new Error('Target selection drift');
for (let index = 0; index < LANGUAGES.length; index++) {
  const language = LANGUAGES[index],
    selected = selection[index],
    original = upstream.get(language.id);
  if (
    !original ||
    original.ISO639P3code !== selected.iso ||
    language.iso !== selected.iso ||
    language.difficulty !== selected.difficulty ||
    language.sourceName !== original.Name ||
    language.name !== (selected.name ?? original.Name) ||
    JSON.stringify(language.aliases) !==
      JSON.stringify([...new Set([selected.iso, original.Name, ...selected.aliases])]) ||
    categories.get(language.id) !== 'Spoken_L1_Language' ||
    language.isolate !== (original.Is_Isolate === 'true')
  )
    throw new Error(`Target metadata drift: ${language.id}`);
  const full = [...(paths.get(language.id)?.split('/') ?? []), language.id];
  let previous = -1;
  for (const id of language.lineage.slice(1)) {
    const position = full.indexOf(id);
    if (position <= previous)
      throw new Error(`Invented or reversed relationship: ${language.id}/${id}`);
    previous = position;
  }
  if (language.lineage[1] !== (original.Family_ID || language.id))
    throw new Error(`Family root drift: ${language.id}`);
}
for (const node of PARLANCE_NODES) {
  if (node.kind === 'group' && node.parentId && node.name !== upstream.get(node.id)?.Name)
    throw new Error(`Family name drift: ${node.id}`);
}
console.log(
  `Parlance: ${LANGUAGES.length} targets and all compressed relationships match Glottolog 5.2`,
);
