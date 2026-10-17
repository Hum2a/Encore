/** Staff-facing Summit dex catalog (frozen pools only). */

export interface SummitDexPoolSummary {
  id: string;
  version: number;
  name: string;
  ruleset: string;
  setCount: number;
  /** Challenges that pin this exact pool@version. */
  challenges: string[];
}

export interface SummitDexSetEntry {
  poolId: string;
  poolVersion: number;
  poolRef: string;
  ruleset: string;
  setId: string;
  species: string;
  speciesId: string;
  types: string[];
  item: string | null;
  ability: string;
  nature: string;
  level: number;
  bst: number;
  tags: string[];
  weight: number;
  moves: string[];
  /** Challenge ids that pin this pool version. */
  challenges: string[];
}

/** One named Smogon analysis set, as Showdown export text. */
export interface SummitSmogonSet {
  name: string;
  showdown: string;
}

export interface SummitSmogonSetsResponse {
  format: string;
  species: string;
  sets: SummitSmogonSet[];
}

export interface SummitDexResponse {
  pools: SummitDexPoolSummary[];
  sets: SummitDexSetEntry[];
}

/** Gap report for a pool draft vs latest frozen content. */
export interface SummitPoolDraftGapReport {
  poolId: string;
  draftVersion: number;
  ruleset: string;
  setCount: number;
  frozenVersion: number | null;
  addedSetIds: string[];
  removedSetIds: string[];
  missingText: {
    species: string[];
    abilities: string[];
    items: string[];
    moves: string[];
  };
  missingSprites: string[];
  coverageMissing: string[];
  coveragePending: string[];
  errors: string[];
}
