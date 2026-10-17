import countriesPayload from './data/countries-v1.json' with { type: 'json' };
import { continentForScope, type AtlasCountry, type AtlasScope } from './types.js';

type Payload = {
  readonly version: number;
  readonly countries: readonly AtlasCountry[];
};

const payload = countriesPayload as unknown as Payload;

export const COUNTRIES: readonly AtlasCountry[] = payload.countries;
export const ANSWER_POOL: readonly AtlasCountry[] = COUNTRIES.filter((c) => c.answerEligible);

/** Answer-eligible countries for a world or continent scope. World order is unchanged. */
export function answerPoolForScope(scope: AtlasScope): readonly AtlasCountry[] {
  const continent = continentForScope(scope);
  if (!continent) return ANSWER_POOL;
  return ANSWER_POOL.filter((country) => country.continent === continent);
}

const byId = new Map(COUNTRIES.map((c) => [c.id, c]));

export function countryInScope(countryId: string, scope: AtlasScope): boolean {
  const country = byId.get(countryId);
  if (!country) return false;
  const continent = continentForScope(scope);
  return continent === null || country.continent === continent;
}

export function getCountry(id: string): AtlasCountry {
  const country = byId.get(id);
  if (!country) throw new Error(`Unknown Atlas country: ${id}`);
  return country;
}

export function hasCountry(id: string): boolean {
  return byId.has(id);
}

/** Normalize for alias matching: lowercase, strip accents, collapse punctuation. */
export function normalizeCountryQuery(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function allNames(country: AtlasCountry): string[] {
  return [country.name, ...country.aliases];
}

/** Exact normalised match against name or alias. Ambiguous aliases are not used. */
export function resolveCountryQuery(raw: string): AtlasCountry | null {
  const q = normalizeCountryQuery(raw);
  if (!q) return null;
  const hits: AtlasCountry[] = [];
  for (const country of COUNTRIES) {
    for (const name of allNames(country)) {
      if (normalizeCountryQuery(name) === q) {
        hits.push(country);
        break;
      }
    }
  }
  if (hits.length === 1) return hits[0]!;
  return null;
}

export function searchCountries(raw: string, limit = 12): readonly AtlasCountry[] {
  const q = normalizeCountryQuery(raw);
  if (!q) return [];
  const scored: { country: AtlasCountry; score: number }[] = [];
  for (const country of COUNTRIES) {
    let best = Infinity;
    for (const name of allNames(country)) {
      const n = normalizeCountryQuery(name);
      if (n === q) best = Math.min(best, 0);
      else if (n.startsWith(q)) best = Math.min(best, 1);
      else if (n.includes(q)) best = Math.min(best, 2);
    }
    if (best < Infinity) scored.push({ country, score: best });
  }
  scored.sort((a, b) => a.score - b.score || a.country.name.localeCompare(b.country.name));
  return scored.slice(0, limit).map((row) => row.country);
}
