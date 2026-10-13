import { getAnimal, getTaxon } from '@encore/game-kinship';

export interface TaxonSummary {
  id: string;
  title: string;
  scientificName?: string | undefined;
  description?: string | undefined;
  extract?: string | undefined;
  imageUrl?: string | undefined;
  wikiUrl?: string | undefined;
  source: 'wikipedia' | 'local';
  rank?: string | undefined;
}

const summaryCache = new Map<string, TaxonSummary>();

interface WikipediaApiResponse {
  title?: string | undefined;
  description?: string | undefined;
  extract?: string | undefined;
  thumbnail?:
    | {
        source: string;
        width: number;
        height: number;
      }
    | undefined;
  originalimage?:
    | {
        source: string;
      }
    | undefined;
  content_urls?:
    | {
        desktop?:
          | {
              page: string;
            }
          | undefined;
      }
    | undefined;
}

async function fetchFromWikipedia(term: string): Promise<WikipediaApiResponse | null> {
  const cleanTerm = term.trim().replace(/\s+/g, '_');
  if (!cleanTerm) return null;

  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTerm)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (!res.ok) return null;
    const data = (await res.json()) as WikipediaApiResponse;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function getLocalFallbackSummary(
  id: string,
  rank?: string | undefined,
  name?: string | undefined,
  scientificName?: string | undefined,
): TaxonSummary {
  try {
    const animal = getAnimal(id);
    return {
      id,
      title: animal.name,
      scientificName: animal.scientificName,
      description: `${animal.difficulty.toUpperCase()} difficulty puzzle species`,
      extract: `${animal.name} (${animal.scientificName}) is an animal species in the taxonomy classification dataset. Known aliases: ${animal.aliases.length > 0 ? animal.aliases.join(', ') : 'None'}.`,
      wikiUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(animal.scientificName.replace(/\s+/g, '_'))}`,
      source: 'local',
      rank: rank || 'species',
    };
  } catch {
    // If not an animal, check taxon
    try {
      const taxon = getTaxon(id);
      return {
        id,
        title: taxon.name,
        description: `Taxonomic ${taxon.rank}`,
        extract: `${taxon.name} is a taxonomic ${taxon.rank} grouping in the biological tree of life.`,
        wikiUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(taxon.name.replace(/\s+/g, '_'))}`,
        source: 'local',
        rank: taxon.rank,
      };
    } catch {
      return {
        id,
        title: name || 'Taxonomic Group',
        scientificName,
        description: rank ? `Taxonomic ${rank}` : undefined,
        extract: `${name || 'This group'} is part of the classification tree of life.`,
        source: 'local',
        rank,
      };
    }
  }
}

export async function fetchTaxonSummary(params: {
  id: string;
  query: string;
  fallbackQuery?: string | undefined;
  rank?: string | undefined;
  scientificName?: string | undefined;
}): Promise<TaxonSummary> {
  const { id, query, fallbackQuery, rank, scientificName } = params;

  if (summaryCache.has(id)) {
    return summaryCache.get(id)!;
  }

  // 1. Try primary query (e.g. scientific name or taxon name)
  let wikiData = await fetchFromWikipedia(query);

  // 2. If no thumbnail or no extract, try fallback query (e.g. common name)
  if ((!wikiData || !wikiData.extract || !wikiData.thumbnail) && fallbackQuery) {
    const fallbackData = await fetchFromWikipedia(fallbackQuery);
    if (fallbackData?.extract) {
      wikiData = {
        title: fallbackData.title || wikiData?.title,
        description: fallbackData.description || wikiData?.description,
        extract: fallbackData.extract || wikiData?.extract,
        thumbnail: fallbackData.thumbnail || wikiData?.thumbnail,
        originalimage: fallbackData.originalimage || wikiData?.originalimage,
        content_urls: fallbackData.content_urls || wikiData?.content_urls,
      };
    }
  }

  if (wikiData && wikiData.extract) {
    const summary: TaxonSummary = {
      id,
      title: wikiData.title || query,
      scientificName: scientificName || (query !== wikiData.title ? query : undefined),
      description: wikiData.description,
      extract: wikiData.extract,
      imageUrl: wikiData.thumbnail?.source || wikiData.originalimage?.source,
      wikiUrl:
        wikiData.content_urls?.desktop?.page ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent((wikiData.title || query).replace(/\s+/g, '_'))}`,
      source: 'wikipedia',
      rank,
    };
    summaryCache.set(id, summary);
    return summary;
  }

  // 3. Fallback to local taxonomy metadata
  const localSummary = getLocalFallbackSummary(id, rank, query, scientificName);
  summaryCache.set(id, localSummary);
  return localSummary;
}
