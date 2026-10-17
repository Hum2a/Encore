import {
  attackingTypes,
  defensiveMultiplier,
  type CompiledSet,
} from '@encore/game-summit';

export interface CoverageSummary {
  /** Types where half or more of the six take 2x or worse. */
  defensiveHoles: string[];
  /** Defending types none of the six can hit for super-effective damage. */
  coverageGaps: string[];
  /** One or two lines for the draft UI. */
  lines: string[];
}

const damaging = (set: CompiledSet) =>
  set.moves.filter((m) => m.category !== 'Status' && m.power > 0);

function canHitTypeSe(
  team: readonly CompiledSet[],
  generation: number,
  defType: string,
): boolean {
  const stubAbility = { id: 'noability', name: 'None' };
  return team.some((mon) =>
    damaging(mon).some((move) => {
      const stub = {
        ...mon,
        types: [defType],
        ability: stubAbility,
      } as CompiledSet;
      return defensiveMultiplier(generation, stub, move.type) >= 2;
    }),
  );
}

/**
 * Live defensive / coverage hole summary for a drafted six (P05).
 * Pure and simulator-free. Empty team yields an empty summary.
 */
export function draftCoverageSummary(
  team: readonly CompiledSet[],
  generation: number,
): CoverageSummary {
  if (team.length === 0) {
    return { defensiveHoles: [], coverageGaps: [], lines: [] };
  }

  const types = attackingTypes(generation).filter((t) => t !== '???');
  const threshold = Math.ceil(team.length / 2);
  const defensiveHoles = types.filter(
    (type) => team.filter((mon) => defensiveMultiplier(generation, mon, type) >= 2).length >= threshold,
  );

  const coverageGaps = types.filter(
    (defType) => defType !== 'Normal' && !canHitTypeSe(team, generation, defType),
  );

  const lines: string[] = [];
  if (defensiveHoles.length > 0) {
    const shown = defensiveHoles.slice(0, 4).join(', ');
    lines.push(
      defensiveHoles.length > 4
        ? `Shared weakness risk: ${shown}, +${defensiveHoles.length - 4} more.`
        : `Shared weakness risk: ${shown}.`,
    );
  }
  if (coverageGaps.length > 0) {
    const shown = coverageGaps.slice(0, 4).join(', ');
    lines.push(
      coverageGaps.length > 4
        ? `No super-effective answer into: ${shown}, +${coverageGaps.length - 4} more.`
        : `No super-effective answer into: ${shown}.`,
    );
  }
  if (lines.length === 0) {
    lines.push('Coverage looks even - no big shared holes on this six.');
  }

  return { defensiveHoles, coverageGaps, lines };
}
