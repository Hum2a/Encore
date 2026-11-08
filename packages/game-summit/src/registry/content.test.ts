import { buildFormat } from '@encore/battle-engine';
import { describe, expect, it } from 'vitest';
import challengeSource from '../../content/challenges/red-mt-silver.js';
import locationSource from '../../content/locations/mt-silver.js';
import redSource from '../../content/trainers/red.js';
import { createContentRegistry, summitContent, toBattleSet } from './content.js';
import { summitText } from './text.js';
import { FROZEN_CONTENT, TEXT_SNAPSHOTS } from '../generated/index.js';
import { getRuleset, listRulesets, moveCategory } from './ruleset.js';
import {
  challengeSourceSchema,
  frozenArtifactSchema,
  rulesetSchema,
  textSnapshotSchema,
  locationSourceSchema,
  toEngineModifier,
  trainerSourceSchema,
  type CompiledSet,
} from './schemas.js';

const pool = summitContent.get('pool', 'gen3-classic@1');
const red = summitContent.get('trainer', 'red@1');
const allSets: Array<[string, CompiledSet]> = [
  ...pool.sets.map((s): [string, CompiledSet] => [`pool ${s.id}`, s]),
  ...red.team.map((s): [string, CompiledSet] => [`red ${s.id}`, s]),
];

describe('frozen v1 content', () => {
  it('ships the pool, Red, Mt. Silver and the summit challenge', () => {
    expect(pool.sets).toHaveLength(36);
    expect(red.team.map((s) => s.species)).toEqual([
      'Pikachu',
      'Espeon',
      'Snorlax',
      'Venusaur',
      'Charizard',
      'Blastoise',
    ]);
    expect(red.lead).toEqual({ policy: 'fixed', slot: 0 });
    expect(summitContent.get('location', 'mt-silver@1').stage).toBe('snow-peak');
    expect(summitContent.get('challenge', 'summit@1').pool).toEqual({
      id: 'gen3-classic',
      version: 1,
    });
    expect(summitContent.latest('challenge', 'summit')!.version).toBeGreaterThanOrEqual(3);
  });

  it.each(allSets)('%s has 4 moves and description text for everything it uses', (_, set) => {
    expect(set.moves).toHaveLength(4);
    const describe = (kind: 'species' | 'abilities' | 'items' | 'moves', id: string) =>
      summitText.describe('gen3', kind, id);
    expect(describe('species', set.speciesId)).toBeTruthy();
    expect(describe('abilities', set.ability.id)).toBeTruthy();
    if (set.item) expect(describe('items', set.item.id)).toBeTruthy();
    for (const move of set.moves) expect(describe('moves', move.id), move.id).toBeTruthy();
  });

  it('keeps description text to ASCII hyphens', () => {
    const text = summitText.text('gen3')!;
    const all = [text.species, text.abilities, text.items, text.moves].flatMap(Object.values);
    expect(all.filter((t) => /[‐-―]/.test(t))).toEqual([]);
  });

  it('applies the Gen 3 type-based category split', () => {
    const shadowBall = pool.sets.flatMap((s) => s.moves).find((m) => m.id === 'shadowball');
    const crunch = pool.sets.flatMap((s) => s.moves).find((m) => m.id === 'crunch');
    expect(shadowBall?.category).toBe('Physical');
    expect(crunch?.category).toBe('Special');
  });

  it('converts sets to engine input without the simulator', () => {
    expect(toBattleSet(red.team[0]!)).toEqual({
      species: 'Pikachu',
      item: 'Light Ball',
      ability: 'Static',
      nature: 'Timid',
      level: 100,
      moves: ['Thunderbolt', 'Iron Tail', 'Quick Attack', 'Thunder Wave'],
      evs: { hp: 4, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    });
  });

  it('throws for versions that are not frozen and rejects corrupt snapshots', () => {
    expect(() => summitContent.get('pool', 'gen3-classic@99')).toThrow(/not frozen/);
    const broken = createContentRegistry([{ kind: 'pool', id: 'x', version: 1 }]);
    expect(() => broken.list('pool')).toThrow();
  });

  it('ships frozen content and text that pass the full schemas (the runtime only checks shape)', () => {
    for (const artifact of FROZEN_CONTENT) frozenArtifactSchema.parse(artifact);
    for (const snapshot of TEXT_SNAPSHOTS) textSnapshotSchema.parse(snapshot);
  });
});

describe('authored sources', () => {
  it('validate against their schemas', () => {
    expect(trainerSourceSchema.parse(redSource).id).toBe('red');
    expect(locationSourceSchema.parse(locationSource).id).toBe('mt-silver');
    expect(challengeSourceSchema.parse(challengeSource).id).toBe('summit');
  });

  it('rejects long dashes in copy and mismatched team sizes', () => {
    expect(
      trainerSourceSchema.safeParse({ ...redSource, lines: { intro: 'Hi — there', outro: '.' } })
        .success,
    ).toBe(false);
    expect(challengeSourceSchema.safeParse({ ...challengeSource, teamSize: 3 }).success).toBe(
      false,
    );
  });
});

describe('rulesets', () => {
  it('declares gen1 to gen9 with valid engine formats', () => {
    const rulesets = listRulesets();
    expect(rulesets.map((r) => r.id)).toEqual([
      'gen1',
      'gen2',
      'gen3',
      'gen4',
      'gen5',
      'gen6',
      'gen7',
      'gen8',
      'gen9',
    ]);
    for (const ruleset of rulesets) {
      rulesetSchema.parse(ruleset);
      expect(buildFormat(ruleset.id, [])).toBe(ruleset.formatId);
    }
    expect(getRuleset('gen3')).toMatchObject({ categorySplit: 'by-type', spriteGen: 'gen3' });
    expect(getRuleset('gen4').categorySplit).toBe('per-move');
    expect(() => getRuleset('gen10')).toThrow(/Unknown ruleset/);
  });

  it('maps move categories by ruleset', () => {
    const fire = { type: 'Fire', category: 'Physical' as const };
    expect(moveCategory(getRuleset('gen3'), fire)).toBe('Special');
    expect(moveCategory(getRuleset('gen4'), fire)).toBe('Physical');
    expect(moveCategory(getRuleset('gen3'), { type: 'Fire', category: 'Status' })).toBe('Status');
  });

  it('passes challenge modifiers straight to the engine', () => {
    expect(buildFormat('gen3', [toEngineModifier({ kind: 'sleepClause' })])).toBe(
      'gen3customgame@@@Sleep Clause Mod',
    );
  });
});
