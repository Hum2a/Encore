/**
 * Node-only: `npm run summit:assets`. Mirrors every sprite the content needs
 * from Pokémon Showdown into apps/web/public/summit/sprites/ and writes
 * sprites-manifest.json (public copy plus a byte-identical package copy).
 * Needs normal internet access; `--check` runs offline.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Icons, Sprites, type GraphicsGen } from '@pkmn/img';
import { Dex } from '@pkmn/sim';
import { compileContent } from '../compiler/compile.js';
import { getRuleset } from '../registry/ruleset.js';
import type { FrozenArtifact } from '../registry/schemas.js';
import {
  compactSpriteEntry,
  DEFAULT_SPRITE_STYLE,
  spriteStyleKey,
  typeIconId,
  type SpriteEntry,
  type SpriteManifest,
} from '../sprites.js';
import { spriteManifestSchema } from '../sprites-schema.js';
import { toId, toSlug } from '../ids.js';
import { readContentSources, readFrozen } from './run-content.js';
import { createSimContentDex } from './sim-dex.js';

export const SHOWDOWN_SPRITES = 'https://play.pokemonshowdown.com/sprites/';
export const POKEAPI_ITEMS =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/';
export const POKEAPI_FRLG =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-iii/firered-leafgreen/';
/** Extra graphics styles accepted by `--styles`. */
export const OPTIONAL_STYLES = ['gen3frlg', 'gen3rs', 'gen5ani', 'ani'] as const;

export interface Candidate {
  url: string;
  /** Folder (or `pokeapi-frlg`) the file comes from. */
  source: string;
}
export interface AssetRequest {
  id: string;
  style: string;
  /** Human label for errors, e.g. `species Pikachu`. */
  label: string;
  /** Candidate source that counts as "not a fallback". */
  primary: string;
  candidates: Candidate[];
}

export interface SpriteNeeds {
  /** species id -> { name, num, default styles from rulesets } */
  species: Map<string, { name: string; num: number; rulesetStyles: Set<string> }>;
  /** sprite id -> trainer id */
  trainers: Map<string, string>;
  items: Map<string, string>;
  types: Set<string>;
}

const CATEGORIES = ['Physical', 'Special', 'Status'] as const;

/** Everything the frozen and current content references. */
export function collectSpriteNeeds(artifacts: readonly FrozenArtifact[]): SpriteNeeds {
  const needs: SpriteNeeds = {
    species: new Map(),
    trainers: new Map(),
    items: new Map(),
    types: new Set(),
  };
  const generations = new Set<number>();
  for (const artifact of artifacts) {
    if (artifact.kind !== 'pool' && artifact.kind !== 'trainer') continue;
    const ruleset = getRuleset(artifact.ruleset);
    generations.add(ruleset.generation);
    if (artifact.kind === 'trainer') needs.trainers.set(artifact.sprite, artifact.id);
    for (const set of artifact.kind === 'pool' ? artifact.sets : artifact.team) {
      const species = needs.species.get(set.speciesId) ?? {
        name: set.species,
        num: Dex.species.get(set.speciesId).num,
        rulesetStyles: new Set<string>(),
      };
      species.rulesetStyles.add(ruleset.spriteGen);
      needs.species.set(set.speciesId, species);
      if (set.item) needs.items.set(set.item.id, set.item.name);
      for (const type of set.types) needs.types.add(type);
      for (const move of set.moves) needs.types.add(move.type);
    }
  }
  // Every type of each generation in use, so the UI can show any badge.
  for (const gen of generations) {
    for (const type of Dex.forGen(gen).types.all()) {
      if (type.exists && !type.isNonstandard) needs.types.add(type.name);
    }
  }
  return needs;
}

function folderOf(url: string): string {
  const match = /\/sprites\/([^/]+)\/[^/]+$/.exec(url);
  return match ? match[1]! : url;
}

function dedupe(candidates: Candidate[]): Candidate[] {
  const seen = new Set<string>();
  return candidates.filter((c) => !seen.has(c.url) && seen.add(c.url));
}

/**
 * Fallback chain for one Pokémon style variant: requested style -> gen3 ->
 * gen5 -> dex (front only) -> PokeAPI FireRed/LeafGreen.
 */
export function pokemonCandidates(
  name: string,
  num: number,
  style: string,
  options: { back: boolean; shiny: boolean },
): Candidate[] {
  const side = options.back ? 'p1' : 'p2';
  const showdown = (gen: string) => {
    const url = Sprites.getPokemon(name, {
      gen: gen as GraphicsGen,
      side,
      shiny: options.shiny,
    }).url;
    return { url, source: folderOf(url) };
  };
  const dex = Sprites.getDexPokemon(name, { gen: 'dex', shiny: options.shiny }).url;
  const pokeapi = `${POKEAPI_FRLG}${options.back ? 'back/' : ''}${options.shiny ? 'shiny/' : ''}${num}.png`;
  const chain = [style, 'gen3', 'gen5'].filter((gen) => gen !== 'dex').map(showdown);
  if (style === 'dex') chain.unshift({ url: dex, source: folderOf(dex) });
  chain.push({ url: dex, source: folderOf(dex) });
  if (num > 0 && num <= 386) chain.push({ url: pokeapi, source: 'pokeapi-frlg' });
  return dedupe(chain);
}

/** Trainer sprite, then the closest Showdown variants of the trainer id. */
export function trainerCandidates(spriteId: string, trainerId: string): Candidate[] {
  const names = [
    spriteId,
    ...['-gen3', '-gen3rs', '-gen4', '-gen2', '-gen1', ''].map((s) => trainerId + s),
  ];
  return dedupe(names.map((name) => ({ url: Sprites.getAvatar(name), source: name })));
}

/** Showdown's kebab-case item icon, then the id spelling, then PokeAPI's item sprite. */
export function itemCandidates(id: string, name: string): Candidate[] {
  const slug = toSlug(name);
  return dedupe([
    { url: `${SHOWDOWN_SPRITES}itemicons/${slug}.png`, source: 'itemicons' },
    { url: `${SHOWDOWN_SPRITES}itemicons/${id}.png`, source: 'itemicons' },
    { url: `${POKEAPI_ITEMS}${slug}.png`, source: 'pokeapi-items' },
  ]);
}

/** Every download the needs imply, for the default style(s) plus extra styles. */
export function planAssetRequests(
  needs: SpriteNeeds,
  extraStyles: readonly string[] = [],
): AssetRequest[] {
  const requests: AssetRequest[] = [];
  for (const [id, species] of [...needs.species].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const styles = new Set([DEFAULT_SPRITE_STYLE, ...species.rulesetStyles, ...extraStyles]);
    for (const style of styles) {
      for (const back of [false, true]) {
        for (const shiny of [false, true]) {
          const key = spriteStyleKey({ style, back, shiny });
          requests.push({
            id,
            style: key,
            primary: key,
            label: `species ${species.name}`,
            candidates: pokemonCandidates(species.name, species.num, style, { back, shiny }),
          });
        }
      }
    }
  }
  for (const [spriteId, trainerId] of needs.trainers) {
    requests.push({
      id: spriteId,
      style: 'trainers',
      primary: spriteId,
      label: `trainer ${trainerId}`,
      candidates: trainerCandidates(spriteId, trainerId),
    });
  }
  for (const [id, name] of needs.items) {
    requests.push({
      id,
      style: 'itemicons',
      primary: 'itemicons',
      label: `item ${name}`,
      candidates: itemCandidates(id, name),
    });
  }
  for (const type of [...needs.types].sort()) {
    requests.push({
      id: typeIconId(type),
      style: 'types',
      primary: 'types',
      label: `type ${type}`,
      candidates: [{ url: Icons.getType(type).url, source: 'types' }],
    });
  }
  for (const category of CATEGORIES) {
    requests.push({
      id: toId(category),
      style: 'categories',
      primary: 'categories',
      label: `category ${category}`,
      candidates: [{ url: `${SHOWDOWN_SPRITES}categories/${category}.png`, source: 'categories' }],
    });
  }
  return requests;
}

// ---------------------------------------------------------------------------
// Download and image checks

export interface FetchResponse {
  status: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}
export type FetchLike = (
  url: string,
  init: { headers: Record<string, string> },
) => Promise<FetchResponse>;

export type FetchResult = { kind: 'ok'; bytes: Uint8Array } | { kind: 'missing'; status: number };

const USER_AGENT = 'EncoreSummitAssets/1 (+https://encore.casa)';

/** 404/410 are "missing" (try the next fallback). Errors, 429 and 5xx are retried. */
export async function fetchWithRetry(
  fetchFn: FetchLike,
  url: string,
  options: { retries?: number; delayMs?: number } = {},
): Promise<FetchResult> {
  const retries = options.retries ?? 3;
  let lastError = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, (options.delayMs ?? 500) * attempt));
    }
    try {
      const response = await fetchFn(url, { headers: { 'User-Agent': USER_AGENT } });
      if (response.status === 404 || response.status === 410) {
        return { kind: 'missing', status: response.status };
      }
      if (response.status >= 200 && response.status < 300) {
        return { kind: 'ok', bytes: new Uint8Array(await response.arrayBuffer()) };
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = (error as Error).message;
    }
  }
  throw new Error(`GET ${url} failed after ${retries + 1} attempts (${lastError})`);
}

/** Pixel size and extension of a PNG or GIF; null if neither. */
export function imageInfo(bytes: Uint8Array): { ext: 'png' | 'gif'; w: number; h: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) {
    return { ext: 'png', w: view.getUint32(16), h: view.getUint32(20) };
  }
  if (bytes.length >= 10 && String.fromCharCode(...bytes.slice(0, 4)) === 'GIF8') {
    return { ext: 'gif', w: view.getUint16(6, true), h: view.getUint16(8, true) };
  }
  return null;
}

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function sortManifest(manifest: SpriteManifest): SpriteManifest {
  const sorted: SpriteManifest = {};
  for (const id of Object.keys(manifest).sort()) {
    const styles = manifest[id]!;
    sorted[id] = Object.fromEntries(
      Object.keys(styles)
        .sort()
        .map((s) => [s, styles[s]!]),
    );
  }
  return sorted;
}

/** `src/generated/sprites-runtime.json`: the compact copy the bundle ships. */
export function runtimeManifestBody(manifest: SpriteManifest): string {
  const out: Record<string, Record<string, string>> = {};
  for (const id of Object.keys(manifest).sort()) {
    for (const style of Object.keys(manifest[id]!).sort()) {
      (out[id] ??= {})[style] = compactSpriteEntry(manifest[id]![style]!);
    }
  }
  return `${JSON.stringify(out)}\n`;
}

export function manifestBody(manifest: SpriteManifest): string {
  return `${JSON.stringify(sortManifest(manifest), null, 2)}\n`;
}

// ---------------------------------------------------------------------------
// Sync

export interface SyncSpritesOptions {
  /** packages/game-summit */
  packageDir: string;
  /** apps/web/public */
  publicDir: string;
  /** Extra graphics styles (`gen3frlg`, `gen3rs`, `gen5ani`, `ani`). */
  styles?: readonly string[];
  /** `check` never touches the network: every needed sprite must be mirrored and intact. */
  mode: 'write' | 'check';
  /** Re-download even when the file is already mirrored. */
  refresh?: boolean;
  fetch?: FetchLike;
  concurrency?: number;
  retryDelayMs?: number;
  log?: (line: string) => void;
  /** Override the content scan (tests). */
  artifacts?: readonly FrozenArtifact[];
}

export interface SyncSpritesResult {
  ok: boolean;
  requests: number;
  downloaded: string[];
  reused: number;
  /** Mirrored from a fallback source: `id style <- source`. */
  fallbacks: string[];
  errors: string[];
}

/** Frozen artifacts plus whatever the current sources compile to (new content needs sprites first). */
export async function contentArtifacts(packageDir: string): Promise<FrozenArtifact[]> {
  const frozen = await readFrozen(join(packageDir, 'src', 'generated'));
  const sources = await readContentSources(packageDir);
  const compiled = compileContent({
    sources,
    frozen: frozen.artifacts,
    coverage: { pendingSeverity: 'warning', entries: {} },
    dexFor: createSimContentDex,
  });
  return [...frozen.artifacts, ...compiled.artifacts];
}

export async function syncSprites(options: SyncSpritesOptions): Promise<SyncSpritesResult> {
  const log = options.log ?? (() => {});
  const spritesDir = join(options.publicDir, 'summit', 'sprites');
  const publicManifest = join(spritesDir, 'sprites-manifest.json');
  const packageManifest = join(options.packageDir, 'src', 'generated', 'sprites-manifest.json');
  const runtimeManifest = join(options.packageDir, 'src', 'generated', 'sprites-runtime.json');
  const extra = options.styles ?? [];
  const unknownStyle = extra.find((s) => !(OPTIONAL_STYLES as readonly string[]).includes(s));
  if (unknownStyle)
    throw new Error(
      `Unknown sprite style "${unknownStyle}" (allowed: ${OPTIONAL_STYLES.join(', ')})`,
    );

  const artifacts = options.artifacts ?? (await contentArtifacts(options.packageDir));
  const requests = planAssetRequests(collectSpriteNeeds(artifacts), extra);
  const manifest: SpriteManifest = existsSync(publicManifest)
    ? spriteManifestSchema.parse(JSON.parse(await readFile(publicManifest, 'utf8')))
    : {};
  const result: SyncSpritesResult = {
    ok: false,
    requests: requests.length,
    downloaded: [],
    reused: 0,
    fallbacks: [],
    errors: [],
  };

  const fileFor = (entry: SpriteEntry) =>
    join(options.publicDir, ...entry.path.split('/').filter(Boolean));
  const intact = async (entry: SpriteEntry | undefined) => {
    if (!entry || !existsSync(fileFor(entry))) return false;
    return sha256(await readFile(fileFor(entry))) === entry.sha256;
  };

  const handle = async (request: AssetRequest) => {
    const existing = manifest[request.id]?.[request.style];
    if (!options.refresh && (await intact(existing))) {
      result.reused++;
      return;
    }
    if (options.mode === 'check') {
      result.errors.push(
        `${request.label}: ${request.style} sprite is ${existing ? 'changed on disk' : 'not mirrored'}. Run "npm run summit:assets".`,
      );
      return;
    }
    if (!options.fetch) throw new Error('syncSprites needs a fetch implementation in write mode');
    const tried: string[] = [];
    for (const candidate of request.candidates) {
      const fetched = await fetchWithRetry(options.fetch, candidate.url, {
        delayMs: options.retryDelayMs ?? 500,
      });
      if (fetched.kind === 'missing') {
        tried.push(`${candidate.source} (${fetched.status})`);
        continue;
      }
      const info = imageInfo(fetched.bytes);
      if (!info) {
        tried.push(`${candidate.source} (not a PNG or GIF)`);
        continue;
      }
      const path = `/summit/sprites/${request.style}/${request.id}.${info.ext}`;
      const entry: SpriteEntry = { path, w: info.w, h: info.h, sha256: sha256(fetched.bytes) };
      if (candidate.source !== request.primary) {
        entry.fallbackFrom = candidate.source;
        result.fallbacks.push(`${request.id} ${request.style} <- ${candidate.source}`);
      }
      const file = fileFor(entry);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, fetched.bytes);
      (manifest[request.id] ??= {})[request.style] = entry;
      result.downloaded.push(path);
      log(`downloaded ${path}${entry.fallbackFrom ? ` (from ${entry.fallbackFrom})` : ''}`);
      return;
    }
    result.errors.push(
      `${request.label} (${request.id}): no ${request.style} sprite after fallbacks; tried ${tried.join(', ')}`,
    );
  };

  const queue = [...requests];
  const workers = Array.from({ length: Math.max(1, options.concurrency ?? 6) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      try {
        await handle(next);
      } catch (error) {
        result.errors.push(`${next.label} (${next.id}) ${next.style}: ${(error as Error).message}`);
      }
    }
  });
  await Promise.all(workers);

  const body = manifestBody(manifest);
  if (options.mode === 'write') {
    // Write successes even when some sprites failed, so a rerun only fetches what is missing.
    await mkdir(spritesDir, { recursive: true });
    await writeFile(publicManifest, body);
    await mkdir(dirname(packageManifest), { recursive: true });
    await writeFile(packageManifest, body);
    await writeFile(runtimeManifest, runtimeManifestBody(manifest));
  } else {
    const packageBody = existsSync(packageManifest) ? await readFile(packageManifest, 'utf8') : '';
    if (packageBody.replace(/\r\n/g, '\n') !== body) {
      result.errors.push(
        'packages/game-summit/src/generated/sprites-manifest.json does not match the public manifest. Run "npm run summit:assets".',
      );
    }
    const runtimeBody = existsSync(runtimeManifest) ? await readFile(runtimeManifest, 'utf8') : '';
    if (runtimeBody.replace(/\r\n/g, '\n') !== runtimeManifestBody(manifest)) {
      result.errors.push(
        'packages/game-summit/src/generated/sprites-runtime.json is out of date. Run "npm run summit:assets".',
      );
    }
  }
  result.errors.sort();
  result.fallbacks.sort();
  result.downloaded.sort();
  result.ok = result.errors.length === 0;
  return result;
}
