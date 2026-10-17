import { describe, expect, it } from 'vitest';
import { buildAdminLegalityData, buildLegalityData } from './legality.js';
import type { SpriteManifest } from '../sprites.js';

const emptySprites = {} as SpriteManifest;

describe('admin legality snapshots', () => {
  it('keeps the sprite-limited Gen 3 builder separate from the full dex', () => {
    const sandbox = buildLegalityData(emptySprites);
    const admin = buildAdminLegalityData('gen3');
    expect(sandbox.ruleset).toBe('gen3');
    expect(sandbox.species).toEqual([]);
    expect(admin.ruleset).toBe('gen3');
    expect(admin.species.length).toBeGreaterThan(100);
    expect(admin.species.map((row) => row[0])).toContain('tyranitar');
    expect(admin.moves.length).toBeGreaterThan(0);
    expect(admin.items.length).toBeGreaterThan(0);
  });

  it('limits each snapshot to species from that generation', () => {
    const gen1 = buildAdminLegalityData('gen1');
    const gen9 = buildAdminLegalityData('gen9');
    const gen1Ids = gen1.species.map((row) => row[0]);
    const gen9Ids = new Set(gen9.species.map((row) => row[0]));
    expect(gen1.ruleset).toBe('gen1');
    expect(gen1Ids).toContain('pikachu');
    expect(gen1Ids).not.toContain('sprigatito');
    expect(gen9.ruleset).toBe('gen9');
    expect(gen9Ids.has('sprigatito')).toBe(true);
    expect(gen9Ids.has('pikachu')).toBe(true);
    expect(new Set(gen1Ids).size).toBe(gen1Ids.length);
    const pikachu = gen1.species.find((row) => row[0] === 'pikachu')!;
    const thunderbolt = gen1.moves.find((move) => move[0] === 'thunderbolt');
    expect(thunderbolt).toBeTruthy();
    expect(pikachu[5]).toContain(gen1.moves.indexOf(thunderbolt!));
  });
});
