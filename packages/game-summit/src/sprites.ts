import runtimeJson from './generated/sprites-runtime.json' with { type: 'json' };
import { toId } from './ids.js';

/**
 * Self-hosted sprites (`npm run summit:assets`). Encore's CSP only allows
 * same-origin images, so every sprite is mirrored under
 * apps/web/public/summit/sprites/ and described by sprites-manifest.json:
 * `{ [id]: { [style]: { path, w, h, sha256, fallbackFrom? } } }`.
 * The package keeps a byte-identical copy in src/generated/ so lookups are
 * synchronous (sizes known before the image loads, so no layout shift).
 */
export interface SpriteEntry {
  /** Same-origin URL path, e.g. `/summit/sprites/gen3/pikachu.png`. */
  path: string;
  /** Intrinsic pixel size. Render at integer multiples only. */
  w: number;
  h: number;
  sha256: string;
  /** Source actually used when the requested style was unavailable (e.g. `gen5-back`). */
  fallbackFrom?: string | undefined;
}
export type SpriteManifest = Record<string, Record<string, SpriteEntry>>;

/**
 * The bundle ships `sprites-runtime.json`, a compact copy written by
 * `summit:assets`: `{ [id]: { [style]: "WxH" } }`, with a `g` suffix for GIFs
 * and `@source` for a fallback. The path is always
 * `/summit/sprites/<style>/<id>.<png|gif>`. (The full manifest keeps hashes
 * for tooling.)
 */
const COMPACT = /^(\d+)x(\d+)(g?)(?:@(.+))?$/;

export function compactSpriteEntry(entry: SpriteEntry): string {
  return `${entry.w}x${entry.h}${entry.path.endsWith('.gif') ? 'g' : ''}${
    entry.fallbackFrom !== undefined ? `@${entry.fallbackFrom}` : ''
  }`;
}

function expand(id: string, style: string, value: string): SpriteEntry {
  const m = COMPACT.exec(value);
  if (!m) throw new Error('Corrupt Summit sprite manifest');
  const entry: SpriteEntry = {
    path: `/summit/sprites/${style}/${id}.${m[3] ? 'gif' : 'png'}`,
    w: Number(m[1]),
    h: Number(m[2]),
    sha256: '',
  };
  if (m[4] !== undefined) entry.fallbackFrom = m[4];
  return entry;
}

/** Cheap structural check (the full zod schema runs in tooling and tests). */
function asManifest(source: unknown): SpriteManifest {
  if (source && typeof source === 'object') {
    const out: SpriteManifest = {};
    let compact = false;
    for (const [id, styles] of Object.entries(source as Record<string, unknown>)) {
      if (!styles || typeof styles !== 'object') break;
      for (const [style, value] of Object.entries(styles as Record<string, unknown>)) {
        if (typeof value !== 'string') continue;
        compact = true;
        (out[id] ??= {})[style] = expand(id, style, value);
      }
    }
    if (compact) return out;
  }
  const fail = (): never => {
    throw new Error('Corrupt Summit sprite manifest');
  };
  if (!source || typeof source !== 'object') fail();
  for (const styles of Object.values(source as Record<string, unknown>)) {
    if (!styles || typeof styles !== 'object') fail();
    for (const entry of Object.values(styles as Record<string, Partial<SpriteEntry>>)) {
      if (
        !entry ||
        typeof entry.path !== 'string' ||
        !entry.path.startsWith('/summit/sprites/') ||
        !Number.isInteger(entry.w) ||
        !Number.isInteger(entry.h)
      ) {
        fail();
      }
    }
  }
  return source as SpriteManifest;
}

/** Base graphics styles for Pokémon. `gen3` is the launch default. */
export const POKEMON_SPRITE_STYLES = ['gen3', 'gen3frlg', 'gen3rs', 'gen5ani', 'ani'] as const;
export type PokemonSpriteStyle = (typeof POKEMON_SPRITE_STYLES)[number];
export const DEFAULT_SPRITE_STYLE: PokemonSpriteStyle = 'gen3';
/** Manifest styles for non-Pokémon assets. */
export const ASSET_STYLES = ['trainers', 'itemicons', 'types', 'categories'] as const;
export type AssetStyle = (typeof ASSET_STYLES)[number];

export interface SpriteOptions {
  style?: string;
  back?: boolean;
  shiny?: boolean;
}

/** Manifest style key, matching Showdown's folders: `gen3-back-shiny`. */
export function spriteStyleKey(options: SpriteOptions = {}): string {
  return `${options.style ?? DEFAULT_SPRITE_STYLE}${options.back ? '-back' : ''}${options.shiny ? '-shiny' : ''}`;
}

/** Manifest id for a type badge (`???`, Curse's Gen 2-4 type, becomes `unknown`). */
export function typeIconId(type: string): string {
  return toId(type) || 'unknown';
}

export interface SpriteHit {
  ok: true;
  id: string;
  style: string;
  url: string;
  w: number;
  h: number;
  animated: boolean;
  fallbackFrom?: string | undefined;
}
export interface SpriteMiss {
  ok: false;
  /** `unknown-id`: nothing mirrored for this id; `missing-style`: id known, style not mirrored. */
  reason: 'unknown-id' | 'missing-style';
  id: string;
  style: string;
  /** Styles that do exist for this id. */
  available: string[];
}
export type SpriteResult = SpriteHit | SpriteMiss;

export interface SpriteResolver {
  /** A Pokémon sprite by species name or id. */
  spriteFor(species: string, options?: SpriteOptions): SpriteResult;
  trainerSprite(spriteId: string): SpriteResult;
  itemIcon(item: string): SpriteResult;
  typeIcon(type: string): SpriteResult;
  categoryIcon(category: string): SpriteResult;
  /** Raw lookup by manifest id and style. */
  lookup(id: string, style: string): SpriteResult;
}

export function createSpriteResolver(source: unknown): SpriteResolver {
  let manifest: SpriteManifest | null = null;
  const get = () => (manifest ??= asManifest(source));
  const lookup = (id: string, style: string): SpriteResult => {
    const styles = get()[id];
    const entry = styles?.[style];
    if (!entry) {
      return {
        ok: false,
        reason: styles ? 'missing-style' : 'unknown-id',
        id,
        style,
        available: styles ? Object.keys(styles).sort() : [],
      };
    }
    const hit: SpriteHit = {
      ok: true,
      id,
      style,
      url: entry.path,
      w: entry.w,
      h: entry.h,
      animated: entry.path.endsWith('.gif'),
    };
    if (entry.fallbackFrom !== undefined) hit.fallbackFrom = entry.fallbackFrom;
    return hit;
  };
  return {
    lookup,
    spriteFor: (species, options) => lookup(toId(species), spriteStyleKey(options)),
    trainerSprite: (spriteId) => lookup(spriteId, 'trainers'),
    itemIcon: (item) => lookup(toId(item), 'itemicons'),
    typeIcon: (type) => lookup(typeIconId(type), 'types'),
    categoryIcon: (category) => lookup(toId(category), 'categories'),
  };
}

/** Sprites mirrored with this build. */
export const summitSprites: SpriteResolver = /* @__PURE__ */ createSpriteResolver(runtimeJson);

/** Shorthand for `summitSprites.spriteFor`. */
export function spriteFor(species: string, options?: SpriteOptions): SpriteResult {
  return summitSprites.spriteFor(species, options);
}
