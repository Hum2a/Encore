import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { summitContent } from '../registry/content.js';
import {
  collectSpriteNeeds,
  fetchWithRetry,
  imageInfo,
  itemCandidates,
  planAssetRequests,
  pokemonCandidates,
  syncSprites,
  trainerCandidates,
  type FetchLike,
} from './assets.js';

/** Minimal valid PNG header (IHDR only) with the given size. */
function png(w: number, h: number): Uint8Array {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, w);
  view.setUint32(20, h);
  return bytes;
}

/** A fake network: url -> status or bytes; records every request. */
function fakeFetch(routes: (url: string) => number | Uint8Array): FetchLike & { calls: string[] } {
  const calls: string[] = [];
  const fn = (async (url: string) => {
    calls.push(url);
    const route = routes(url);
    if (typeof route === 'number') {
      return { status: route, arrayBuffer: async () => new ArrayBuffer(0) };
    }
    return { status: 200, arrayBuffer: async () => route.slice().buffer };
  }) as FetchLike & { calls: string[] };
  fn.calls = calls;
  return fn;
}

describe('candidate chains', () => {
  it('falls back requested style -> gen3 -> gen5 -> dex -> PokeAPI FRLG', () => {
    expect(pokemonCandidates('Pikachu', 25, 'gen3frlg', { back: true, shiny: true })).toEqual([
      // @pkmn/img already knows FRLG has no back sprites and resolves to gen3.
      {
        url: 'https://play.pokemonshowdown.com/sprites/gen3-back-shiny/pikachu.png',
        source: 'gen3-back-shiny',
      },
      {
        url: 'https://play.pokemonshowdown.com/sprites/gen5-back-shiny/pikachu.png',
        source: 'gen5-back-shiny',
      },
      {
        url: 'https://play.pokemonshowdown.com/sprites/dex-shiny/pikachu.png',
        source: 'dex-shiny',
      },
      {
        url: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-iii/firered-leafgreen/back/shiny/25.png',
        source: 'pokeapi-frlg',
      },
    ]);
    expect(pokemonCandidates('Pikachu', 25, 'gen5ani', { back: false, shiny: false })[0]).toEqual({
      url: 'https://play.pokemonshowdown.com/sprites/gen5ani/pikachu.gif',
      source: 'gen5ani',
    });
  });

  it('tries the trainer sprite, then the closest variants', () => {
    expect(trainerCandidates('red-gen3', 'red').map((c) => c.source)).toEqual([
      'red-gen3',
      'red-gen3rs',
      'red-gen4',
      'red-gen2',
      'red-gen1',
      'red',
    ]);
    expect(itemCandidates('choiceband', 'Choice Band').map((c) => c.url)).toEqual([
      'https://play.pokemonshowdown.com/sprites/itemicons/choice-band.png',
      'https://play.pokemonshowdown.com/sprites/itemicons/choiceband.png',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/choice-band.png',
    ]);
  });

  it('plans four launch styles per species plus trainers, items, types and categories', () => {
    const needs = collectSpriteNeeds([
      summitContent.get('pool', 'gen3-classic@1'),
      summitContent.get('trainer', 'red@1'),
    ]);
    expect(needs.species.size).toBe(42);
    expect(needs.types.size).toBe(18);
    const requests = planAssetRequests(needs);
    const count = (style: string) => requests.filter((r) => r.style === style).length;
    expect(count('gen3')).toBe(42);
    expect(count('gen3-back-shiny')).toBe(42);
    expect(count('trainers')).toBe(1);
    expect(count('itemicons')).toBe(7);
    expect(count('types')).toBe(18);
    expect(count('categories')).toBe(3);
    expect(requests).toHaveLength(42 * 4 + 1 + 7 + 18 + 3);
    expect(
      planAssetRequests(needs, ['gen3frlg']).filter((r) => r.style.startsWith('gen3frlg')),
    ).toHaveLength(42 * 4);
  });
});

describe('fetchWithRetry', () => {
  it('retries transient failures, then succeeds', async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts++;
      if (attempts === 1) throw new Error('ECONNRESET');
      if (attempts === 2) return { status: 503, arrayBuffer: async () => new ArrayBuffer(0) };
      return { status: 200, arrayBuffer: async () => png(1, 1).buffer as ArrayBuffer };
    };
    const result = await fetchWithRetry(flaky, 'https://x/a.png', { delayMs: 0 });
    expect(result.kind).toBe('ok');
    expect(attempts).toBe(3);
  });

  it('treats 404 as missing without retrying, and gives up after 3 retries', async () => {
    const missing = fakeFetch(() => 404);
    expect(await fetchWithRetry(missing, 'https://x/a.png', { delayMs: 0 })).toEqual({
      kind: 'missing',
      status: 404,
    });
    expect(missing.calls).toHaveLength(1);
    const down = fakeFetch(() => 500);
    await expect(fetchWithRetry(down, 'https://x/a.png', { delayMs: 0 })).rejects.toThrow(
      'GET https://x/a.png failed after 4 attempts (HTTP 500)',
    );
    expect(down.calls).toHaveLength(4);
  });

  it('reads PNG and GIF sizes and rejects anything else', () => {
    expect(imageInfo(png(96, 64))).toEqual({ ext: 'png', w: 96, h: 64 });
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 50, 0, 46, 0]);
    expect(imageInfo(gif)).toEqual({ ext: 'gif', w: 50, h: 46 });
    expect(imageInfo(new TextEncoder().encode('<!doctype html><html>'))).toBeNull();
  });
});

describe('syncSprites', () => {
  let dir: string;
  const artifacts = [summitContent.get('trainer', 'red@1')];
  const options = (fetch: FetchLike, mode: 'write' | 'check' = 'write') => ({
    packageDir: join(dir, 'pkg'),
    publicDir: join(dir, 'public'),
    mode,
    fetch,
    artifacts,
    retryDelayMs: 0,
  });
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'summit-assets-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('mirrors files, records fallbacks and only downloads what is missing', async () => {
    // No gen3 back sprites for Pikachu: it must fall back to gen5.
    const network = fakeFetch((url) =>
      /gen3-back(-shiny)?\/pikachu/.test(url) ? 404 : png(url.includes('trainers') ? 80 : 64, 64),
    );
    const first = await syncSprites(options(network));
    expect(first.errors).toEqual([]);
    expect(first.downloaded.length).toBe(first.requests);
    expect(first.fallbacks).toEqual([
      'pikachu gen3-back <- gen5-back',
      'pikachu gen3-back-shiny <- gen5-back-shiny',
    ]);
    const manifest = JSON.parse(
      readFileSync(join(dir, 'public', 'summit', 'sprites', 'sprites-manifest.json'), 'utf8'),
    );
    expect(manifest.pikachu['gen3-back']).toMatchObject({
      path: '/summit/sprites/gen3-back/pikachu.png',
      w: 64,
      h: 64,
      fallbackFrom: 'gen5-back',
    });
    expect(manifest['red-gen3'].trainers).toMatchObject({ w: 80, h: 64 });
    expect(manifest['red-gen3'].trainers.fallbackFrom).toBeUndefined();
    expect(
      readFileSync(join(dir, 'pkg', 'src', 'generated', 'sprites-manifest.json'), 'utf8'),
    ).toBe(JSON.stringify(manifest, null, 2) + '\n');

    const calls = network.calls.length;
    const second = await syncSprites(options(network));
    expect(second.downloaded).toEqual([]);
    expect(second.reused).toBe(second.requests);
    expect(network.calls.length).toBe(calls);
    expect((await syncSprites(options(network, 'check'))).ok).toBe(true);

    // A corrupted file is re-fetched (write) or reported (check).
    writeFileSync(join(dir, 'public', 'summit', 'sprites', 'gen3', 'pikachu.png'), 'oops');
    const check = await syncSprites(options(network, 'check'));
    expect(check.errors).toEqual([
      'species Pikachu: gen3 sprite is changed on disk. Run "npm run summit:assets".',
    ]);
    expect((await syncSprites(options(network))).downloaded).toEqual([
      '/summit/sprites/gen3/pikachu.png',
    ]);
  });

  it('fails loudly, naming the species, when every fallback 404s', async () => {
    const network = fakeFetch((url) => (/pikachu\.png$|\/25\.png$/.test(url) ? 404 : png(64, 64)));
    const result = await syncSprites(options(network));
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toBe(
      'species Pikachu (pikachu): no gen3 sprite after fallbacks; tried gen3 (404), gen5 (404), dex (404), pokeapi-frlg (404)',
    );
    // Successes are still recorded so a rerun only fetches what is missing.
    const manifest = JSON.parse(
      readFileSync(join(dir, 'public', 'summit', 'sprites', 'sprites-manifest.json'), 'utf8'),
    );
    expect(manifest.charizard.gen3).toBeDefined();
    expect(manifest.pikachu).toBeUndefined();
  });

  it('rejects unknown optional styles', async () => {
    await expect(
      syncSprites({ ...options(fakeFetch(() => 404)), styles: ['gen9'] }),
    ).rejects.toThrow(/Unknown sprite style "gen9"/);
  });
});
