/** Test-only mechanical fixtures, not a published pool or trainer roster. */
import { makeRng } from '@encore/engine-core';
import { battleSeeds } from '../seed.js';
import type { Action, BattleSet, BattleSetup, Snapshot } from '../types.js';
const examples: BattleSet[] = [
  {
    species: 'Starmie',
    ability: 'Natural Cure',
    moves: ['Surf', 'Thunderbolt', 'Ice Beam', 'Recover'],
    item: 'Leftovers',
  },
  {
    species: 'Gengar',
    ability: 'Levitate',
    moves: ['Thunderbolt', 'Ice Punch', 'Psychic', 'Hypnosis'],
  },
  {
    species: 'Machamp',
    ability: 'Guts',
    moves: ['Cross Chop', 'Rock Slide', 'Earthquake', 'Bulk Up'],
  },
  {
    species: 'Snorlax',
    ability: 'Immunity',
    moves: ['Body Slam', 'Earthquake', 'Shadow Ball', 'Curse'],
    item: 'Leftovers',
  },
  { species: 'Skarmory', ability: 'Keen Eye', moves: ['Drill Peck', 'Spikes', 'Toxic', 'Roar'] },
  {
    species: 'Tyranitar',
    ability: 'Sand Stream',
    moves: ['Rock Slide', 'Earthquake', 'Crunch', 'Dragon Dance'],
  },
  {
    species: 'Blastoise',
    ability: 'Torrent',
    moves: ['Surf', 'Ice Beam', 'Earthquake', 'Rapid Spin'],
  },
  {
    species: 'Alakazam',
    ability: 'Synchronize',
    moves: ['Psychic', 'Fire Punch', 'Thunder Punch', 'Recover'],
  },
];
export function fixtureSetup(index: number): BattleSetup {
  const rng = makeRng(`fixture-${index}`);
  const left = rng.shuffle(examples).slice(0, 3);
  const right = rng.shuffle(examples).slice(0, 3);
  const seeds = battleSeeds(`fixture-${index}`);
  return {
    format: 'gen3customgame',
    seed: seeds.battle,
    p1: { name: 'Player', lead: index % 3, team: left },
    p2: {
      name: 'Opponent',
      team: right,
      ai: { profile: index % 2 ? 'greedy' : 'random', seed: seeds.ai },
    },
  };
}
export function scriptedAction(state: Snapshot, index: number): Action {
  if (state.needSwitch) return { type: 'switch', idx: state.switches[0]! };
  const legal = state.moves.map((m, idx) => ({ m, idx })).filter(({ m }) => !m.disabled);
  // Prefer damaging moves, avoiding recovery/stall in the pinned scripted suite.
  const moves = legal.filter(({ m }) => m.category !== 'Status');
  return {
    type: 'move',
    idx: (moves.length ? moves : legal)[index % (moves.length || legal.length)]!.idx,
  };
}
