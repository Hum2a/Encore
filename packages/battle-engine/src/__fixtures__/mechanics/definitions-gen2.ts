/**
 * Gen 2 mechanics fixtures (test-only): every move the Johto content uses
 * (`gen2/move:<id>` coverage keys), on the simulator's gen2 ruleset. Gen 2
 * has no abilities. Seeds are pinned in goldens.json by
 * `npm run summit:mechanics -- --update --only=gen2-`.
 */
import type { Action, BattleSet } from '../../types.js';
import { type MechanicsDefinition } from './harness.js';

const mon = (species: string, moves: string[]): BattleSet => ({ species, moves });
const dummy = (species: string) => mon(species, ['Splash']);
const m = (idx: number): Action => ({ type: 'move', idx });
/** Literal line prefix. */
const P = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
const fail = (condition: boolean, message: string) => (condition ? null : message);

const gen2 = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ruleset: 'gen2',
  ...definition,
});

const damage = (target: string) => P(`|-damage|p2a: ${target}|`);
const status = (target: string, code: string) =>
  new RegExp(`^\\|-status\\|p2a: ${target}\\|${code}`);

function hit(
  id: string,
  move: string,
  user: string,
  target: string,
  note: string,
  extra: RegExp[] = [],
): MechanicsDefinition {
  return gen2({
    id: `gen2-${id}`,
    covers: [`gen2/move:${id}`],
    note,
    sides: { p1: [mon(user, [move])], p2: [dummy(target)] },
    actions: [m(0)],
    expect: [P(`|move|p1a: ${user}|${move}|p2a: ${target}`), damage(target), ...extra],
    absent: [P(`|-miss|p1a: ${user}`)],
  });
}

export const GEN2_MECHANICS: MechanicsDefinition[] = [
  hit(
    'return',
    'Return',
    'Snorlax',
    'Blissey',
    'Return hits at full power when happiness is left at its default.',
  ),
  hit('earthquake', 'Earthquake', 'Steelix', 'Blissey', 'Earthquake is a strong Ground hit.'),
  hit('irontail', 'Iron Tail', 'Steelix', 'Blissey', 'Iron Tail is a Steel hit. 75% accurate.'),
  hit(
    'shadowball',
    'Shadow Ball',
    'Gengar',
    'Machamp',
    'Shadow Ball is physical in Gen 2, because Ghost is a physical type. Normal types are immune.',
  ),
  hit('psychic', 'Psychic', 'Alakazam', 'Blissey', 'Psychic is a special hit.'),
  hit('icebeam', 'Ice Beam', 'Lapras', 'Blissey', 'Ice Beam is a special hit.'),
  hit('thunderbolt', 'Thunderbolt', 'Ampharos', 'Blissey', 'Thunderbolt is a special hit.'),
  hit('flamethrower', 'Flamethrower', 'Typhlosion', 'Blissey', 'Flamethrower is a special hit.'),
  hit('surf', 'Surf', 'Blastoise', 'Blissey', 'Surf is a special hit.'),
  hit('gigadrain', 'Giga Drain', 'Meganium', 'Snorlax', 'Giga Drain is a Grass hit.'),
  hit('rockslide', 'Rock Slide', 'Golem', 'Blissey', 'Rock Slide is a Rock hit.'),
  hit('wingattack', 'Wing Attack', 'Pidgeot', 'Blissey', 'Wing Attack is a Flying hit.'),
  hit('steelwing', 'Steel Wing', 'Skarmory', 'Blissey', 'Steel Wing is a Steel hit.'),
  hit('dragonbreath', 'Dragon Breath', 'Kingdra', 'Blissey', 'Dragon Breath is a Dragon hit.'),
  hit('crunch', 'Crunch', 'Tyranitar', 'Blissey', 'Crunch is a Dark hit.'),
  hit('crosschop', 'Cross Chop', 'Machamp', 'Blissey', 'Cross Chop is a Fighting hit.'),
  hit(
    'extremespeed',
    'Extreme Speed',
    'Dragonite',
    'Blissey',
    'Extreme Speed is a fast Normal hit.',
  ),
  hit('megahorn', 'Megahorn', 'Heracross', 'Blissey', 'Megahorn is a Bug hit.'),

  gen2({
    id: 'gen2-explosion',
    covers: ['gen2/move:explosion'],
    note: 'Explosion hits and the user faints.',
    sides: { p1: [mon('Forretress', ['Explosion']), dummy('Skarmory')], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Forretress|Explosion|p2a: Snorlax'),
      damage('Snorlax'),
      P('|faint|p1a: Forretress'),
    ],
  }),
  gen2({
    id: 'gen2-rest',
    covers: ['gen2/move:rest'],
    note: 'Rest heals the user and puts it to sleep.',
    sides: { p1: [mon('Snorlax', ['Rest'])], p2: [mon('Tauros', ['Return'])] },
    actions: [m(0), m(0)],
    expect: [
      P('|move|p1a: Snorlax|Rest|p1a: Snorlax'),
      P('|-status|p1a: Snorlax|slp|[from] move: Rest'),
      P('|-heal|p1a: Snorlax|'),
      P('|cant|p1a: Snorlax|slp'),
    ],
  }),
  gen2({
    id: 'gen2-recover',
    covers: ['gen2/move:recover'],
    note: 'Recover heals after the user has been hit.',
    sides: { p1: [mon('Alakazam', ['Recover'])], p2: [mon('Tauros', ['Return'])] },
    actions: [m(0), m(0)],
    expect: [P('|move|p1a: Alakazam|Recover|p1a: Alakazam'), P('|-heal|p1a: Alakazam|')],
  }),
  gen2({
    id: 'gen2-thunderwave',
    covers: ['gen2/move:thunderwave'],
    note: 'Thunder Wave paralyses, but not a Ground type.',
    sides: { p1: [mon('Ampharos', ['Thunder Wave'])], p2: [dummy('Snorlax')] },
    variant: { p1: [mon('Ampharos', ['Thunder Wave'])], p2: [dummy('Steelix')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Ampharos|Thunder Wave|p2a: Snorlax'), status('Snorlax', 'par')],
    check: (_main, variant) =>
      fail(
        Boolean(variant?.log.some((l) => l.includes('|-immune|p2a: Steelix'))),
        'a Ground type was not immune to Thunder Wave',
      ),
  }),
  gen2({
    id: 'gen2-hypnosis',
    covers: ['gen2/move:hypnosis'],
    note: 'Hypnosis puts the target to sleep. 60% accurate.',
    sides: { p1: [mon('Gengar', ['Hypnosis'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Gengar|Hypnosis|p2a: Snorlax'), status('Snorlax', 'slp')],
  }),
  gen2({
    id: 'gen2-sleeppowder',
    covers: ['gen2/move:sleeppowder'],
    note: 'Sleep Powder puts the target to sleep. 75% accurate.',
    sides: { p1: [mon('Meganium', ['Sleep Powder'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Meganium|Sleep Powder|p2a: Snorlax'), status('Snorlax', 'slp')],
  }),
  gen2({
    id: 'gen2-swordsdance',
    covers: ['gen2/move:swordsdance'],
    note: 'Swords Dance raises Attack by 2 stages.',
    sides: { p1: [mon('Scizor', ['Swords Dance'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Scizor|Swords Dance|p1a: Scizor'), P('|-boost|p1a: Scizor|atk|2')],
  }),
  gen2({
    id: 'gen2-agility',
    covers: ['gen2/move:agility'],
    note: 'Agility raises Speed by 2 stages.',
    sides: { p1: [mon('Pidgeot', ['Agility'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Pidgeot|Agility|p1a: Pidgeot'), P('|-boost|p1a: Pidgeot|spe|2')],
  }),
];
