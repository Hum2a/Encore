// Compact frozen record: GBIF id, scientific name, common name, aliases, ranked path.
export type LibraryTaxon = readonly [id: number, rank: number, name: string];
export type LibraryRecord = readonly [
  id: number,
  scientificName: string,
  commonName: string | null,
  aliases: readonly string[],
  lineage: readonly LibraryTaxon[],
];
export interface LibraryWitness {
  readonly version: string;
  readonly record: LibraryRecord;
  readonly index: number;
  readonly siblings: readonly string[];
  readonly count: number;
  readonly shardSiblings: readonly string[];
}
export interface LibraryManifest {
  readonly version: string;
  readonly shardCount: number;
  readonly species: readonly { count: number; root: string; sha256: string }[];
  readonly search: Readonly<Record<string, { count: number; sha256: string }>>;
}
export interface LibrarySearchResult {
  readonly id: string;
  readonly name: string;
  readonly scientificName: string;
}
