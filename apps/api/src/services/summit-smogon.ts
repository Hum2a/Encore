import {
  isSmogonFormat,
  smogonFormatGeneration,
  smogonSetsForSpecies,
  type SmogonNamedSet,
} from '@encore/game-summit/smogon';

const DUMP_TTL_MS = 10 * 60 * 1000;
const dumps = new Map<string, { expires: number; data: unknown }>();

export class SmogonLookupError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 502,
  ) {
    super(message);
    this.name = 'SmogonLookupError';
  }
}

export async function loadSmogonDump(
  format: string,
  fetchImpl: typeof fetch = fetch,
): Promise<unknown> {
  const now = Date.now();
  const hit = dumps.get(format);
  if (hit && hit.expires > now) return hit.data;
  let res: Response;
  try {
    res = await fetchImpl(`https://data.pkmn.cc/sets/${format}.json`, {
      headers: { accept: 'application/json' },
    });
  } catch {
    throw new SmogonLookupError(`Smogon lookup failed for ${format}.`, 502);
  }
  if (res.status === 404) throw new SmogonLookupError(`No Smogon dump for ${format}.`, 404);
  if (!res.ok) throw new SmogonLookupError(`Smogon lookup failed (${res.status}).`, 502);
  const data: unknown = await res.json();
  dumps.set(format, { expires: now + DUMP_TTL_MS, data });
  return data;
}

export async function lookupSmogonSets(
  format: string,
  species: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ format: string; species: string; sets: SmogonNamedSet[] }> {
  if (!isSmogonFormat(format)) throw new SmogonLookupError('Unknown format.', 400);
  const dump = await loadSmogonDump(format, fetchImpl);
  return smogonSetsResponse(format, species, dump);
}

function smogonSetsResponse(
  format: string,
  species: string,
  dump: unknown,
): { format: string; species: string; sets: SmogonNamedSet[] } {
  const generation = smogonFormatGeneration(format);
  if (!isSmogonFormat(format) || generation === null) {
    throw new SmogonLookupError('Unknown format.', 400);
  }
  const sets = smogonSetsForSpecies(dump, species, generation);
  if (!sets.length) {
    throw new SmogonLookupError(`No Smogon sets for ${species} in ${format}.`, 404);
  }
  return { format, species, sets };
}
