import type { CompiledSet } from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import { draftDisplayOrder, draftTypeOptions } from './draft-picker-utils.js';

const set = (over: Partial<CompiledSet> & Pick<CompiledSet, 'id' | 'species'>): CompiledSet =>
  ({
    speciesId: over.species.toLowerCase(),
    types: ['Normal'],
    item: null,
    ability: { id: 'a', name: 'Ability' },
    nature: 'Hardy',
    level: 50,
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    baseStats: { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 },
    stats: { hp: 150, atk: 100, def: 100, spa: 100, spd: 100, spe: 80 },
    bst: 480,
    moves: [
      {
        id: 'tackle',
        name: 'Tackle',
        type: 'Normal',
        category: 'Physical',
        power: 40,
        accuracy: 100,
        pp: 35,
        priority: 0,
      },
      {
        id: 'growl',
        name: 'Growl',
        type: 'Normal',
        category: 'Status',
        power: 0,
        accuracy: 100,
        pp: 40,
        priority: 0,
      },
    ],
    tags: [],
    weight: 1,
    ...over,
  }) as CompiledSet;

describe('draftDisplayOrder', () => {
  const offer = [
    set({
      id: 'a',
      species: 'Slow',
      stats: { hp: 150, atk: 100, def: 100, spa: 100, spd: 100, spe: 40 },
      bst: 400,
    }),
    set({
      id: 'b',
      species: 'Fast',
      types: ['Fire'],
      tags: ['special'],
      stats: { hp: 150, atk: 100, def: 100, spa: 100, spd: 100, spe: 120 },
      bst: 500,
      moves: [
        {
          id: 'ember',
          name: 'Ember',
          type: 'Fire',
          category: 'Special',
          power: 40,
          accuracy: 100,
          pp: 25,
          priority: 0,
        },
        {
          id: 'growl',
          name: 'Growl',
          type: 'Normal',
          category: 'Status',
          power: 0,
          accuracy: 100,
          pp: 40,
          priority: 0,
        },
      ],
    }),
    set({
      id: 'c',
      species: 'Tank',
      types: ['Water', 'Ground'],
      stats: { hp: 150, atk: 100, def: 100, spa: 100, spd: 100, spe: 50 },
      bst: 600,
    }),
  ];

  it('filters by type and role and sorts by speed or BST', () => {
    expect(draftDisplayOrder(offer, 'offer', 'Fire', 'all')).toEqual([1]);
    expect(draftDisplayOrder(offer, 'speed', 'all', 'all')).toEqual([1, 2, 0]);
    expect(draftDisplayOrder(offer, 'bst', 'all', 'all')).toEqual([2, 1, 0]);
    expect(draftDisplayOrder(offer, 'offer', 'all', 'special')).toEqual([1]);
  });

  it('lists distinct types from the offer', () => {
    expect(draftTypeOptions(offer)).toEqual(['Fire', 'Ground', 'Normal', 'Water']);
  });
});
