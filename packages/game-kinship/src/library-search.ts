import { normalizeAnimalName } from './taxonomy.js';
import type { LibrarySearchResult } from './library-types.js';

export type LibrarySearchRow = readonly [
  name: string,
  id: number,
  scientificName: string,
  commonName: string | null,
];
export function librarySearchKey(query: string): string | null {
  const text = normalizeAnimalName(query);
  return text.length >= 2 ? text.slice(0, 2) : null;
}
export function searchLibraryRows(
  rows: readonly LibrarySearchRow[],
  query: string,
  limit = 8,
): LibrarySearchResult[] {
  const text = normalizeAnimalName(query);
  if (text.length < 2 || !Number.isInteger(limit) || limit < 1) return [];
  const scored = rows
    .flatMap((row) => {
      const name = row[0];
      const score =
        name === text
          ? 0
          : name.startsWith(text)
            ? 1
            : name.split(' ').some((word) => word.startsWith(text))
              ? 2
              : name.includes(text)
                ? 3
                : 4;
      return score < 4 ? [{ row, score }] : [];
    })
    .sort(
      (a, b) =>
        a.score - b.score ||
        (a.row[0] < b.row[0] ? -1 : a.row[0] > b.row[0] ? 1 : a.row[1] - b.row[1]),
    );
  const seen = new Set<number>();
  const results: LibrarySearchResult[] = [];
  for (const { row } of scored) {
    if (seen.has(row[1])) continue;
    seen.add(row[1]);
    results.push({ id: String(row[1]), scientificName: row[2], name: row[3] ?? row[2] });
    if (results.length === limit) break;
  }
  return results;
}
