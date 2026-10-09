import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Maintenance only. Never import this script into generation or the web app.
const output = process.argv.find((arg) => arg.startsWith('--output='))?.slice(9);
if (!output)
  throw new Error('Specify a NEW snapshot path with --output=...; published data is immutable.');
const input = await readFile(resolve('packages/game-kinship/data/animals-v1.txt'), 'utf8');
const ranks = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'];
const rows = input.trim().split(/\r?\n/);
const animals = [];
for (let start = 0; start < rows.length; start += 5) {
  const batch = await Promise.all(
    rows.slice(start, start + 5).map(async (row) => {
      const [name, scientificName, difficulty, aliases] = row.split('|');
      const url = `https://api.gbif.org/v1/species/match?strict=true&name=${encodeURIComponent(scientificName)}`;
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`GBIF ${response.status} for ${scientificName}`);
      let match = await response.json();
      if (match.matchType !== 'EXACT' || match.rank !== 'SPECIES' || match.kingdom !== 'Animalia') {
        throw new Error(`Review ${scientificName}: ${JSON.stringify(match)}`);
      }
      if (match.acceptedUsageKey) {
        const accepted = await fetch(`https://api.gbif.org/v1/species/${match.acceptedUsageKey}`, {
          signal: AbortSignal.timeout(30000),
        });
        if (!accepted.ok) throw new Error(`Cannot resolve synonym ${scientificName}`);
        match = { ...(await accepted.json()), usageKey: match.acceptedUsageKey };
      }
      if ((match.status ?? match.taxonomicStatus) !== 'ACCEPTED' || match.rank !== 'SPECIES')
        throw new Error(`Unaccepted species ${scientificName}`);
      const lineage = ranks.flatMap((rank) => {
        const id = match[`${rank}Key`];
        if (!id || !match[rank]) {
          if (rank === 'kingdom' || rank === 'genus' || rank === 'species')
            throw new Error(`Missing ${rank}: ${scientificName}`);
          return [];
        }
        return [
          { id: String(id), rank, name: rank === 'species' ? match.canonicalName : match[rank] },
        ];
      });
      return {
        id: String(match.usageKey),
        name,
        scientificName: match.canonicalName,
        difficulty,
        aliases: [
          ...(aliases ? aliases.split(',') : []),
          ...(scientificName !== match.canonicalName ? [scientificName] : []),
        ],
        lineage,
      };
    }),
  );
  animals.push(...batch);
  console.log(`Validated ${animals.length}/${rows.length} species`);
}
if (new Set(animals.map((animal) => animal.id)).size !== animals.length)
  throw new Error('Duplicate species');
const nodes = new Map();
for (const animal of animals) {
  let parentId = null;
  for (const node of animal.lineage) {
    const value = { ...node, parentId };
    if (nodes.has(node.id) && JSON.stringify(nodes.get(node.id)) !== JSON.stringify(value))
      throw new Error(`Inconsistent ancestry: ${node.name}`);
    nodes.set(node.id, value);
    parentId = node.id;
  }
}
const snapshot = {
  version: 1,
  retrieved: '2026-10-09',
  source: 'GBIF Backbone Taxonomy',
  sourceUrl: 'https://doi.org/10.15468/39omei',
  datasetKey: 'd7dddbf4-2cf0-4f39-9b2a-bb099caae36c',
  license: 'CC BY 4.0',
  nodes: [...nodes.values()],
  animals: animals.map((animal) => ({ ...animal, lineage: animal.lineage.map((node) => node.id) })),
};
await writeFile(resolve(output), `${JSON.stringify(snapshot, null, 2)}\n`, { flag: 'wx' });
console.log(`Wrote frozen snapshot to ${output}`);
