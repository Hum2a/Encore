import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchTaxonSummary, getLocalFallbackSummary } from './kinship-wiki';

describe('kinship-wiki summary fetcher', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('generates a robust local fallback summary for known animals', () => {
    const fallback = getLocalFallbackSummary('5219404', 'species');
    expect(fallback.id).toBe('5219404');
    expect(fallback.title).toBe('Lion');
    expect(fallback.scientificName).toBe('Panthera leo');
    expect(fallback.rank).toBe('species');
    expect(fallback.extract).toContain('Panthera leo');
    expect(fallback.source).toBe('local');
  });

  it('generates a robust local fallback summary for known taxa', () => {
    const fallback = getLocalFallbackSummary('9703', 'family');
    expect(fallback.id).toBe('9703');
    expect(fallback.title).toBe('Felidae');
    expect(fallback.rank).toBe('family');
    expect(fallback.extract).toContain('Felidae');
    expect(fallback.source).toBe('local');
  });

  it('fetches summary from Wikipedia API with image and description', async () => {
    const mockWiki = {
      title: 'Lion',
      description: 'Species of large cat',
      extract: 'The lion is a large cat of the genus Panthera native to Africa and India.',
      thumbnail: {
        source: 'https://example.com/lion.jpg',
        width: 300,
        height: 200,
      },
      content_urls: {
        desktop: {
          page: 'https://en.wikipedia.org/wiki/Lion',
        },
      },
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockWiki,
    } as unknown as Response);

    const summary = await fetchTaxonSummary({
      id: 'test-lion',
      query: 'Panthera leo',
      fallbackQuery: 'Lion',
      rank: 'species',
      scientificName: 'Panthera leo',
    });

    expect(summary.title).toBe('Lion');
    expect(summary.extract).toBe(mockWiki.extract);
    expect(summary.imageUrl).toBe(mockWiki.thumbnail.source);
    expect(summary.source).toBe('wikipedia');
    expect(summary.wikiUrl).toBe('https://en.wikipedia.org/wiki/Lion');
  });

  it('falls back to fallbackQuery when primary query does not return an extract', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          title: 'Snow Leopard',
          extract: 'The snow leopard is a large cat native to the mountain ranges of Central Asia.',
          thumbnail: { source: 'https://example.com/snow.jpg' },
        }),
      } as unknown as Response);

    const summary = await fetchTaxonSummary({
      id: 'test-snow-leopard',
      query: 'Uncia uncia',
      fallbackQuery: 'Snow leopard',
      rank: 'species',
    });

    expect(summary.title).toBe('Snow Leopard');
    expect(summary.extract).toContain('Central Asia');
    expect(summary.imageUrl).toBe('https://example.com/snow.jpg');
    expect(summary.source).toBe('wikipedia');
  });

  it('gracefully returns local fallback if network fetch fails', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

    const summary = await fetchTaxonSummary({
      id: '5219416', // Tiger
      query: 'Panthera tigris',
      rank: 'species',
    });

    expect(summary.title).toBe('Tiger');
    expect(summary.scientificName).toBe('Panthera tigris');
    expect(summary.source).toBe('local');
    expect(summary.extract).toBeDefined();
  });
});
