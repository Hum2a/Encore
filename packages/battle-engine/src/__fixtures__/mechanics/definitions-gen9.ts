import type { BattleSet } from '../../types.js';
import { hits, ratio, type MechanicsDefinition } from './harness.js';
import { WORLD_TOUR_ABILITIES, WORLD_TOUR_MOVES } from './world-tour.js';

const mon = (species: string, moves: string[], extra: Partial<BattleSet> = {}): BattleSet => ({
  species,
  moves,
  ...extra,
});
const move = { type: 'move' as const, idx: 0 };
const id = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
const own = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ...definition,
  ruleset: 'gen9',
});

export function createGen9Mechanics(older: MechanicsDefinition[]): MechanicsDefinition[] {
  const needed = new Set([
    ...WORLD_TOUR_ABILITIES.map((a) => `ability:${a}`),
    'item:leftovers',
    ...WORLD_TOUR_MOVES.map(([m]) => `move:${id(m!)}`),
  ]);
  const out: MechanicsDefinition[] = [];
  // Re-run existing behavioural assertions on Gen 9, with separate pinned seeds and hashes.
  for (const definition of older) {
    const covers = definition.covers
      .map((key) => key.replace(/^gen4\//, ''))
      .filter((key) => needed.has(key));
    if (!covers.length) continue;
    covers.forEach((key) => needed.delete(key));
    const cloned: MechanicsDefinition = {
      ...definition,
      id: `gen9-${definition.id.replace(/^gen4-/, '')}`,
      ruleset: 'gen9',
      covers: covers.map((key) => `gen9/${key}`),
      note: `Gen 9 regression: ${definition.note}`,
    };
    if (definition.id === 'synchronize') {
      // Electric types became immune to paralysis in Gen 6.
      cloned.sides = { ...definition.sides, p2: [mon('Mew', ['Thunder Wave'])] };
      cloned.expect = [
        /^\|-status\|p1a: Espeon\|par/,
        /^\|-activate\|p1a: Espeon\|ability: Synchronize/,
        /^\|-status\|p2a: Mew\|par/,
      ];
    }
    if (definition.id === 'overgrow') {
      // Leaf Blade is physical now; keep the target alive so damage is not HP-capped.
      cloned.sides = {
        ...definition.sides,
        p2: [mon('Snorlax', ['Seismic Toss'], { evs: { hp: 252, def: 252 } })],
      };
    }
    out.push(cloned);
  }
  for (const [name, species] of WORLD_TOUR_MOVES) {
    const key = `move:${id(name!)}`;
    if (!needed.has(key)) continue;
    needed.delete(key);
    const turns = name === 'Phantom Force' ? 2 : 1;
    const definition: MechanicsDefinition = own({
      id: `gen9-${id(name!)}`,
      covers: [`gen9/${key}`],
      note: `${name} executes and deals damage under Gen 9 rules.`,
      sides: { p1: [mon(species!, [name!])], p2: [mon('Mew', ['Splash'])] },
      actions: Array.from({ length: turns }, () => move),
      expect: [new RegExp(`^\\|move\\|p1a: ${species}\\|${name}\\|`), /^\|-damage\|p2a: Mew\|/],
      check: (main) =>
        hits(main, 'p2a: Mew').some((n) => n > 0) ? null : 'Expected positive damage',
    });
    if (name === 'Hone Claws') {
      definition.expect = [
        /^\|-boost\|p1a: Meowscarada\|atk\|1/,
        /^\|-boost\|p1a: Meowscarada\|accuracy\|1/,
      ];
      delete definition.check;
    }
    if (name === 'Slack Off') {
      definition.sides.p2 = [mon('Mew', ['Psychic'])];
      definition.actions = [move, move];
      definition.expect = [/^\|-damage\|p1a: Skeledirge\|/, /^\|-heal\|p1a: Skeledirge\|/];
      delete definition.check;
    }
    out.push(definition);
  }
  const extra: MechanicsDefinition[] = [
    own({
      id: 'gen9-thickfat',
      covers: ['gen9/ability:thickfat'],
      note: 'Thick Fat halves incoming Fire damage.',
      sides: {
        p1: [mon('Snorlax', ['Splash'], { ability: 'Thick Fat' })],
        p2: [mon('Mew', ['Flamethrower'])],
      },
      variant: {
        p1: [mon('Snorlax', ['Splash'], { ability: 'Immunity' })],
        p2: [mon('Mew', ['Flamethrower'])],
      },
      actions: [move],
      expect: [/^\|-damage\|p1a: Snorlax\|/],
      absent: [/^\|-crit\|/],
      check: (main, variant) =>
        ratio(hits(main, 'p1a: Snorlax')[0], hits(variant!, 'p1a: Snorlax')[0]) < 0.6
          ? null
          : 'Thick Fat did not halve damage',
    }),
    own({
      id: 'gen9-moldbreaker',
      covers: ['gen9/ability:moldbreaker'],
      note: 'Mold Breaker Earthquake bypasses Levitate.',
      sides: {
        p1: [mon('Excadrill', ['Earthquake'], { ability: 'Mold Breaker' })],
        p2: [mon('Hydreigon', ['Splash'], { ability: 'Levitate' })],
      },
      actions: [move],
      expect: [/^\|-ability\|p1a: Excadrill\|Mold Breaker/, /^\|-damage\|p2a: Hydreigon\|/],
    }),
    own({
      id: 'gen9-cutecharm',
      covers: ['gen9/ability:cutecharm'],
      note: 'Cute Charm infatuates an opposite-gender contact attacker.',
      sides: {
        p1: [mon('Sylveon', ['Splash'], { ability: 'Cute Charm', gender: 'F' })],
        p2: [mon('Mew', ['Tackle'], { gender: 'M' })],
      },
      actions: [move, move, move],
      expect: [/^\|-start\|p2a: Mew\|Attract\|.*Cute Charm/],
    }),
    own({
      id: 'gen9-hydration',
      covers: ['gen9/ability:hydration'],
      note: 'Hydration cures poison during rain.',
      sides: {
        p1: [mon('Goodra', ['Splash'], { ability: 'Hydration' })],
        p2: [mon('Mew', ['Toxic'])],
        options: { startingWeather: 'raindance' },
      },
      actions: [move],
      expect: [
        /^\|-status\|p1a: Goodra\|tox/,
        /^\|-activate\|p1a: Goodra\|ability: Hydration/,
        /^\|-curestatus\|p1a: Goodra\|tox/,
      ],
    }),
    own({
      id: 'gen9-bulletproof',
      covers: ['gen9/ability:bulletproof'],
      note: 'Bulletproof blocks ball and bomb moves such as Shadow Ball.',
      sides: {
        p1: [mon('Kommo-o', ['Splash'], { ability: 'Bulletproof' })],
        p2: [mon('Mew', ['Shadow Ball'])],
      },
      actions: [move],
      expect: [/^\|-immune\|p1a: Kommo-o\|\[from\] ability: Bulletproof/],
      absent: [/^\|-damage\|p1a: Kommo-o\|/],
    }),
    own({
      id: 'gen9-thermalexchange',
      covers: ['gen9/ability:thermalexchange'],
      note: 'Thermal Exchange raises Attack when a Fire move hits.',
      sides: {
        p1: [mon('Baxcalibur', ['Splash'], { ability: 'Thermal Exchange' })],
        p2: [mon('Mew', ['Flamethrower'])],
      },
      actions: [move],
      expect: [
        /^\|-ability\|p1a: Baxcalibur\|Thermal Exchange\|boost/,
        /^\|-boost\|p1a: Baxcalibur\|atk\|1/,
      ],
    }),
    own({
      id: 'gen9-limber',
      covers: ['gen9/ability:limber'],
      note: 'Limber blocks paralysis.',
      sides: {
        p1: [mon('Hawlucha', ['Splash'], { ability: 'Limber' })],
        p2: [mon('Mew', ['Thunder Wave'])],
      },
      actions: [move],
      expect: [/^\|-immune\|p1a: Hawlucha\|.*Limber/],
      absent: [/^\|-status\|p1a: Hawlucha\|par/],
    }),
  ];
  for (const definition of extra) {
    if (!definition.covers.some((key) => needed.has(key.slice(5)))) continue;
    definition.covers.forEach((key) => needed.delete(key.slice(5)));
    out.push(definition);
  }
  if (needed.size)
    throw new Error(`Missing Gen 9 mechanics definitions: ${[...needed].join(', ')}`);
  return out;
}
