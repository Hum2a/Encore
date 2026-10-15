/**
 * Gen 1 mechanics fixtures (test-only, v2): every move the Gen 1 content uses
 * (`gen1/move:<id>` coverage keys), run on the simulator's gen1 ruleset with
 * no abilities or items. Seeds are pinned in goldens.json by
 * `npm run summit:mechanics -- --update --only=<ids>`. As with Gen 3, the
 * player is p1 and the opponent (random AI) mostly has a single move.
 */
import type { Action, BattleSet } from '../../types.js';
import { hits, type MechanicsDefinition } from './harness.js';

const mon = (species: string, moves: string[]): BattleSet => ({ species, moves });
const dummy = (species: string) => mon(species, ['Splash']);
const m = (idx: number): Action => ({ type: 'move', idx });
/** Literal line prefix. */
const P = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
const fail = (condition: boolean, message: string) => (condition ? null : message);

const gen1 = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ruleset: 'gen1',
  ...definition,
});

/** A plain damaging hit from p1 onto a dummy, with optional extra lines. */
function hit(
  id: string,
  move: string,
  user: string,
  target: string,
  note: string,
  extra: RegExp[] = [],
): MechanicsDefinition {
  return gen1({
    id: `gen1-${id}`,
    covers: [`gen1/move:${id.replace(/-.*$/, '')}`],
    note,
    sides: { p1: [mon(user, [move])], p2: [dummy(target)] },
    actions: [m(0)],
    expect: [P(`|move|p1a: ${user}|${move}|p2a: ${target}`), ...extra],
  });
}

const damage = (target: string) => P(`|-damage|p2a: ${target}|`);
const superEffective = (target: string) => P(`|-supereffective|p2a: ${target}`);
const status = (target: string, code: string) =>
  new RegExp(`^\\|-status\\|p2a: ${target}\\|${code}`);

export const GEN1_MECHANICS: MechanicsDefinition[] = [
  // Normal-type hits and their Gen 1 rules
  gen1({
    id: 'gen1-bodyslam',
    covers: ['gen1/move:bodyslam'],
    note: 'Body Slam paralyses 30% of the time, but never a Normal type in Gen 1.',
    sides: { p1: [mon('Tauros', ['Body Slam'])], p2: [dummy('Starmie')] },
    variant: { p1: [mon('Tauros', ['Body Slam'])], p2: [dummy('Chansey')] },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Tauros|Body Slam|p2a: Starmie'),
      damage('Starmie'),
      status('Starmie', 'par'),
    ],
    check: (_main, variant) =>
      fail(
        Boolean(variant) && !variant!.log.some((l) => l.startsWith('|-status|p2a: Chansey|par')),
        'a Normal type was paralysed by Body Slam',
      ),
  }),
  gen1({
    id: 'gen1-hyperbeam',
    covers: ['gen1/move:hyperbeam'],
    note: 'Hyper Beam needs no recharge after a knockout in Gen 1, but does after a plain hit.',
    sides: { p1: [mon('Tauros', ['Hyper Beam'])], p2: [dummy('Rattata'), dummy('Snorlax')] },
    actions: [m(0), m(0), m(0)],
    expect: [
      P('|move|p1a: Tauros|Hyper Beam|p2a: Rattata'),
      P('|faint|p2a: Rattata'),
      P('|move|p1a: Tauros|Hyper Beam|p2a: Snorlax'),
      P('|-mustrecharge|p1a: Tauros'),
      P('|cant|p1a: Tauros|recharge'),
    ],
    check: (main) =>
      fail(
        !main.steps[1]!.some((l) => l.startsWith('|-mustrecharge|')),
        'Hyper Beam asked for a recharge after a knockout',
      ),
  }),
  hit(
    'slash',
    'Slash',
    'Persian',
    'Snorlax',
    'Slash crits almost every time from a fast Gen 1 user.',
    [P('|-crit|p2a: Snorlax'), damage('Snorlax')],
  ),
  gen1({
    id: 'gen1-selfdestruct',
    covers: ['gen1/move:selfdestruct'],
    note: 'Self-Destruct hits hard and the user faints.',
    sides: { p1: [mon('Snorlax', ['Self-Destruct']), dummy('Chansey')], p2: [dummy('Tauros')] },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Snorlax|Self-Destruct|p2a: Tauros'),
      damage('Tauros'),
      P('|faint|p1a: Snorlax'),
    ],
  }),
  gen1({
    id: 'gen1-explosion',
    covers: ['gen1/move:explosion'],
    note: 'Explosion hits harder than Self-Destruct and the user faints.',
    sides: { p1: [mon('Golem', ['Explosion']), dummy('Chansey')], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Golem|Explosion|p2a: Snorlax'),
      damage('Snorlax'),
      P('|faint|p1a: Golem'),
    ],
  }),
  gen1({
    id: 'gen1-doublekick',
    covers: ['gen1/move:doublekick'],
    note: 'Double Kick strikes twice.',
    sides: { p1: [mon('Jolteon', ['Double Kick'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Jolteon|Double Kick|p2a: Snorlax'), P('|-hitcount|p2a: Snorlax|2')],
    check: (main) => fail(hits(main, 'p2a: Snorlax').length === 2, 'expected two hits'),
  }),
  hit('drillpeck', 'Drill Peck', 'Dodrio', 'Exeggutor', 'Drill Peck is super effective on Grass.', [
    superEffective('Exeggutor'),
    damage('Exeggutor'),
  ]),

  // Ground, Rock and Water
  gen1({
    id: 'gen1-earthquake',
    covers: ['gen1/move:earthquake'],
    note: 'Earthquake cannot touch a Flying type.',
    sides: { p1: [mon('Rhydon', ['Earthquake'])], p2: [dummy('Zapdos')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Rhydon|Earthquake|p2a: Zapdos'), /^\|-immune\|p2a: Zapdos$/],
  }),
  hit(
    'rockslide',
    'Rock Slide',
    'Golem',
    'Charizard',
    'Rock Slide is four times as strong on Fire/Flying.',
    [superEffective('Charizard'), damage('Charizard')],
  ),
  hit('surf', 'Surf', 'Slowbro', 'Golem', 'Surf is four times as strong on Rock/Ground.', [
    superEffective('Golem'),
    damage('Golem'),
  ]),
  hit('bubblebeam', 'Bubble Beam', 'Persian', 'Golem', 'Bubble Beam may lower Speed.', [
    superEffective('Golem'),
    damage('Golem'),
    P('|-unboost|p2a: Golem|spe|1'),
  ]),

  // Special attacks (one Special stat)
  hit(
    'psychic',
    'Psychic',
    'Alakazam',
    'Snorlax',
    'Psychic may lower Special, which is both special stats in Gen 1.',
    [damage('Snorlax'), P('|-unboost|p2a: Snorlax|spa|1'), P('|-unboost|p2a: Snorlax|spd|1')],
  ),
  hit('blizzard', 'Blizzard', 'Lapras', 'Snorlax', 'Blizzard may freeze.', [
    damage('Snorlax'),
    status('Snorlax', 'frz'),
  ]),
  hit(
    'icebeam',
    'Ice Beam',
    'Chansey',
    'Dragonite',
    'Ice Beam is four times as strong on Dragon/Flying.',
    [superEffective('Dragonite'), damage('Dragonite')],
  ),
  hit(
    'thunderbolt',
    'Thunderbolt',
    'Jolteon',
    'Slowbro',
    'Thunderbolt is super effective on Water.',
    [superEffective('Slowbro'), damage('Slowbro')],
  ),
  hit('fireblast', 'Fire Blast', 'Charizard', 'Venusaur', 'Fire Blast may burn.', [
    superEffective('Venusaur'),
    damage('Venusaur'),
    status('Venusaur', 'brn'),
  ]),
  hit(
    'razorleaf',
    'Razor Leaf',
    'Venusaur',
    'Golem',
    'Razor Leaf crits often and is four times as strong on Rock/Ground.',
    [P('|-crit|p2a: Golem'), superEffective('Golem')],
  ),
  gen1({
    id: 'gen1-seismictoss',
    covers: ['gen1/move:seismictoss'],
    note: "Seismic Toss deals the user's level in damage.",
    sides: { p1: [mon('Alakazam', ['Seismic Toss'])], p2: [dummy('Chansey')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Alakazam|Seismic Toss|p2a: Chansey'), damage('Chansey')],
    check: (main) => fail(hits(main, 'p2a: Chansey')[0] === 100, 'expected exactly 100 damage'),
  }),
  gen1({
    id: 'gen1-nightshade',
    covers: ['gen1/move:nightshade'],
    note: "Night Shade deals the user's level in damage.",
    sides: { p1: [mon('Gengar', ['Night Shade'])], p2: [dummy('Chansey')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Gengar|Night Shade|p2a: Chansey'), damage('Chansey')],
    check: (main) => fail(hits(main, 'p2a: Chansey')[0] === 100, 'expected exactly 100 damage'),
  }),

  // Status moves
  gen1({
    id: 'gen1-thunderwave',
    covers: ['gen1/move:thunderwave'],
    note: 'Thunder Wave paralyses, but not a Ground type.',
    sides: { p1: [mon('Jolteon', ['Thunder Wave'])], p2: [dummy('Snorlax')] },
    variant: { p1: [mon('Jolteon', ['Thunder Wave'])], p2: [dummy('Rhydon')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Jolteon|Thunder Wave|p2a: Snorlax'), status('Snorlax', 'par')],
    check: (_main, variant) =>
      fail(
        Boolean(variant?.log.some((l) => l === '|-immune|p2a: Rhydon')),
        'a Ground type was not immune to Thunder Wave',
      ),
  }),
  hit('stunspore', 'Stun Spore', 'Exeggutor', 'Tauros', 'Stun Spore paralyses.', [
    status('Tauros', 'par'),
  ]),
  hit(
    'sleeppowder',
    'Sleep Powder',
    'Venusaur',
    'Tauros',
    'Sleep Powder puts the target to sleep.',
    [status('Tauros', 'slp')],
  ),
  hit('lovelykiss', 'Lovely Kiss', 'Jynx', 'Tauros', 'Lovely Kiss puts the target to sleep.', [
    status('Tauros', 'slp'),
  ]),
  hit('hypnosis', 'Hypnosis', 'Hypno', 'Tauros', 'Hypnosis puts the target to sleep.', [
    status('Tauros', 'slp'),
  ]),
  hit('confuseray', 'Confuse Ray', 'Lapras', 'Tauros', 'Confuse Ray confuses.', [
    P('|-start|p2a: Tauros|confusion'),
  ]),
  gen1({
    id: 'gen1-agility',
    covers: ['gen1/move:agility'],
    note: 'Agility raises Speed by 2 stages.',
    sides: { p1: [mon('Zapdos', ['Agility'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Zapdos|Agility|p1a: Zapdos'), P('|-boost|p1a: Zapdos|spe|2')],
  }),
  gen1({
    id: 'gen1-swordsdance',
    covers: ['gen1/move:swordsdance'],
    note: 'Swords Dance raises Attack by 2 stages.',
    sides: { p1: [mon('Venusaur', ['Swords Dance'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Venusaur|Swords Dance|p1a: Venusaur'), P('|-boost|p1a: Venusaur|atk|2')],
  }),
  gen1({
    id: 'gen1-amnesia',
    covers: ['gen1/move:amnesia'],
    note: 'Amnesia raises Special (both special stats in Gen 1) by 2 stages.',
    sides: { p1: [mon('Slowbro', ['Amnesia'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Slowbro|Amnesia|p1a: Slowbro'),
      P('|-boost|p1a: Slowbro|spa|2'),
      P('|-boost|p1a: Slowbro|spd|2'),
    ],
  }),
  gen1({
    id: 'gen1-substitute',
    covers: ['gen1/move:substitute'],
    note: 'Substitute spends a quarter of max HP on a decoy.',
    sides: { p1: [mon('Rhydon', ['Substitute'])], p2: [dummy('Tauros')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Rhydon|Substitute|p1a: Rhydon'), P('|-start|p1a: Rhydon|Substitute')],
    check: (main) => {
      const cost = main.log.find((l) => l.startsWith('|-damage|p1a: Rhydon|'));
      return fail(cost?.startsWith('|-damage|p1a: Rhydon|263/350') ?? false, `cost line ${cost}`);
    },
  }),

  // Recovery
  gen1({
    id: 'gen1-softboiled',
    covers: ['gen1/move:softboiled'],
    note: 'Soft-Boiled heals half of max HP after a hit.',
    sides: { p1: [mon('Chansey', ['Soft-Boiled'])], p2: [mon('Tauros', ['Body Slam'])] },
    actions: [m(0)],
    expect: [
      P('|move|p2a: Tauros|Body Slam|p1a: Chansey'),
      P('|move|p1a: Chansey|Soft-Boiled|p1a: Chansey'),
      P('|-heal|p1a: Chansey|'),
    ],
  }),
  gen1({
    id: 'gen1-recover',
    covers: ['gen1/move:recover'],
    note: 'Recover fails at full HP and heals after a hit.',
    sides: { p1: [mon('Alakazam', ['Recover'])], p2: [mon('Tauros', ['Body Slam'])] },
    actions: [m(0), m(0)],
    expect: [
      P('|move|p1a: Alakazam|Recover|p1a: Alakazam'),
      P('|-fail|p1a: Alakazam'),
      P('|move|p1a: Alakazam|Recover|p1a: Alakazam'),
      P('|-heal|p1a: Alakazam|'),
    ],
  }),
  gen1({
    id: 'gen1-rest',
    covers: ['gen1/move:rest'],
    note: 'Rest restores all HP and puts the user to sleep.',
    sides: { p1: [mon('Jynx', ['Rest'])], p2: [mon('Tauros', ['Body Slam'])] },
    actions: [m(0), m(0)],
    expect: [
      P('|move|p2a: Tauros|Body Slam|p1a: Jynx'),
      P('|-status|p1a: Jynx|slp|[from] move: Rest'),
      P('|-heal|p1a: Jynx|270/270 slp|[silent]'),
      P('|cant|p1a: Jynx|slp'),
    ],
  }),
];
