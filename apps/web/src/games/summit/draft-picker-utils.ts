import type { CompiledSet } from '@encore/game-summit';
import { roleOf, type Role } from '@encore/game-summit';

export type DraftSort = 'offer' | 'speed' | 'bst';
export type DraftTypeFilter = 'all' | string;
export type DraftRoleFilter = 'all' | Role;

/** Offer indices to render after filters and sort (original indices for picks). */
export function draftDisplayOrder(
  offer: readonly CompiledSet[],
  sort: DraftSort,
  typeFilter: DraftTypeFilter,
  roleFilter: DraftRoleFilter,
): number[] {
  let indices = offer.map((_, i) => i);
  if (typeFilter !== 'all') {
    const want = typeFilter.toLowerCase();
    indices = indices.filter((i) => offer[i]!.types.some((t) => t.toLowerCase() === want));
  }
  if (roleFilter !== 'all') {
    indices = indices.filter((i) => roleOf(offer[i]!) === roleFilter);
  }
  if (sort === 'speed') {
    indices.sort((a, b) => offer[b]!.stats.spe - offer[a]!.stats.spe || a - b);
  } else if (sort === 'bst') {
    indices.sort((a, b) => offer[b]!.bst - offer[a]!.bst || a - b);
  }
  return indices;
}

export function draftTypeOptions(offer: readonly CompiledSet[]): string[] {
  const types = new Set<string>();
  for (const set of offer) for (const t of set.types) types.add(t);
  return [...types].sort((a, b) => a.localeCompare(b));
}
