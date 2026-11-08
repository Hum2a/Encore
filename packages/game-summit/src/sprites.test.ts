import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SUMMIT_CREDITS, SUMMIT_CREDITS_TEXT, SUMMIT_NOT_AFFILIATED } from './credits.js';
import { summitContent } from './registry/content.js';
import {
  createSpriteResolver,
  spriteFor,
  spriteStyleKey,
  summitSprites,
  typeIconId,
} from './sprites.js';
import { spriteManifestSchema } from './sprites-schema.js';

const repo = new URL('../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, repo));

const fake = createSpriteResolver({
  pikachu: {
    gen3: { path: '/summit/sprites/gen3/pikachu.png', w: 64, h: 64, sha256: 'a'.repeat(64) },
    'gen3frlg-back': {
      path: '/summit/sprites/gen3frlg-back/pikachu.png',
      w: 64,
      h: 64,
      sha256: 'b'.repeat(64),
      fallbackFrom: 'gen3-back',
    },
    gen5ani: { path: '/summit/sprites/gen5ani/pikachu.gif', w: 50, h: 46, sha256: 'c'.repeat(64) },
  },
});

describe('sprite resolver', () => {
  it('builds Showdown-style keys', () => {
    expect(spriteStyleKey()).toBe('gen3');
    expect(spriteStyleKey({ back: true, shiny: true })).toBe('gen3-back-shiny');
    expect(spriteStyleKey({ style: 'gen3frlg', back: true })).toBe('gen3frlg-back');
    expect(typeIconId('???')).toBe('unknown');
    expect(typeIconId('Electric')).toBe('electric');
  });

  it('returns hits with size, animation and fallback source', () => {
    expect(fake.spriteFor('Pikachu')).toEqual({
      ok: true,
      id: 'pikachu',
      style: 'gen3',
      url: '/summit/sprites/gen3/pikachu.png',
      w: 64,
      h: 64,
      animated: false,
    });
    expect(fake.spriteFor('pikachu', { style: 'gen3frlg', back: true })).toMatchObject({
      ok: true,
      fallbackFrom: 'gen3-back',
    });
    expect(fake.spriteFor('pikachu', { style: 'gen5ani' })).toMatchObject({ animated: true });
  });

  it('returns typed misses', () => {
    expect(fake.spriteFor('pikachu', { shiny: true })).toEqual({
      ok: false,
      reason: 'missing-style',
      id: 'pikachu',
      style: 'gen3-shiny',
      available: ['gen3', 'gen3frlg-back', 'gen5ani'],
    });
    expect(fake.spriteFor('Mew')).toEqual({
      ok: false,
      reason: 'unknown-id',
      id: 'mew',
      style: 'gen3',
      available: [],
    });
  });

  it('rejects a malformed manifest on first use', () => {
    const broken = createSpriteResolver({ pikachu: { gen3: { path: 'http://x/y.png' } } });
    expect(() => broken.spriteFor('pikachu')).toThrow();
  });
});

describe('mirrored sprites', () => {
  const pkgManifest = read('packages/game-summit/src/generated/sprites-manifest.json');
  const publicManifest = read('apps/web/public/summit/sprites/sprites-manifest.json');

  it('keeps the package manifest byte-identical to the public one', () => {
    expect(pkgManifest.toString('utf8').replace(/\r\n/g, '\n')).toBe(
      publicManifest.toString('utf8').replace(/\r\n/g, '\n'),
    );
  });

  it('has every file on disk with the recorded sha256', () => {
    const manifest = spriteManifestSchema.parse(JSON.parse(publicManifest.toString('utf8')));
    for (const styles of Object.values(manifest)) {
      for (const entry of Object.values(styles)) {
        const path = fileURLToPath(new URL(`apps/web/public${entry.path}`, repo));
        expect(existsSync(path), entry.path).toBe(true);
        expect(createHash('sha256').update(readFileSync(path)).digest('hex'), entry.path).toBe(
          entry.sha256,
        );
      }
    }
  });

  it('covers every species in all four launch styles, trainers, items, types and categories', () => {
    const sets = [
      ...summitContent.get('pool', 'gen3-classic@1').sets,
      ...summitContent.get('trainer', 'red@1').team,
    ];
    for (const set of sets) {
      for (const back of [false, true]) {
        for (const shiny of [false, true]) {
          const sprite = spriteFor(set.species, { back, shiny });
          expect(sprite.ok, `${set.id} ${spriteStyleKey({ back, shiny })}`).toBe(true);
        }
      }
      if (set.item) expect(summitSprites.itemIcon(set.item.name).ok, set.item.id).toBe(true);
      for (const move of set.moves)
        expect(summitSprites.typeIcon(move.type).ok, move.type).toBe(true);
    }
    expect(summitSprites.trainerSprite('red-gen3')).toMatchObject({ ok: true, w: 80, h: 80 });
    for (const category of ['Physical', 'Special', 'Status']) {
      expect(summitSprites.categoryIcon(category).ok).toBe(true);
    }
    // Gen 3 has 17 types plus "???" (Curse). Fairy is mirrored for later generations.
    expect(summitSprites.typeIcon('???').ok).toBe(true);
    expect(summitSprites.typeIcon('Fairy').ok).toBe(true);
    for (const set of sets) {
      for (const move of set.moves) expect(move.type, set.id).not.toBe('Fairy');
    }
  });
});

describe('credits', () => {
  it('names the sprite source, the engine packages and the not-affiliated notice', () => {
    expect(SUMMIT_CREDITS.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        'Pokémon Showdown sprite archive',
        '@pkmn/sim',
        '@pkmn/img',
        '@smogon/calc',
        'Nostromo',
        'Brian MacIntosh (BMacZero)',
        'pyranostudios',
        'frosty ham',
      ]),
    );
    for (const name of ['@pkmn/sim', '@pkmn/img', '@smogon/calc']) {
      expect(SUMMIT_CREDITS.find((c) => c.name === name)?.license).toBe('MIT License');
    }
    expect(SUMMIT_NOT_AFFILIATED).toMatch(/not affiliated/);
    expect(SUMMIT_CREDITS_TEXT).not.toMatch(/[‐-―]/);
  });
});
