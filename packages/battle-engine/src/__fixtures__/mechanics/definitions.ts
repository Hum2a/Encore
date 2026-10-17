/**
 * Gen 3 mechanics fixtures (test-only, section 15 and Appendix A). Each
 * definition proves one or more `mechanics-coverage.json` keys; seeds are
 * pinned in goldens.json by `npm run summit:mechanics -- --update`.
 * The player is p1 ("Player"); p2 ("Opponent") uses the random AI, so most
 * opponents get a single move to stay scripted.
 */
import type { Action, BattleSet } from '../../types.js';
import { GEN1_MECHANICS } from './definitions-gen1.js';
import { GEN2_MECHANICS } from './definitions-gen2.js';
import { GEN4_MECHANICS, GEN4_OVERGROW } from './definitions-gen4.js';
import { createGen5Mechanics } from './definitions-gen5.js';
import { createGen6Mechanics } from './definitions-gen6.js';
import { createGen7Mechanics } from './definitions-gen7.js';
import { createGen8Mechanics } from './definitions-gen8.js';
import { createGen9Mechanics } from './definitions-gen9.js';
import { createGen9PaldeaMechanics } from './definitions-gen9-paldea.js';
import { heals, hits, hpEvents, moveOrder, ratio, type MechanicsDefinition } from './harness.js';

const mon = (species: string, moves: string[], extra: Partial<BattleSet> = {}): BattleSet => ({
  species,
  moves,
  ...extra,
});
const dummy = (species: string, extra: Partial<BattleSet> = {}) => mon(species, ['Splash'], extra);
const m = (idx: number): Action => ({ type: 'move', idx });
const sw = (idx: number): Action => ({ type: 'switch', idx });
const times = (n: number, action: Action) => Array.from({ length: n }, () => action);
/** Literal line prefix. */
const P = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
const NO_CRIT = /^\|-crit\|/;
const fail = (condition: boolean, message: string) => (condition ? null : message);

const GEN3_MECHANICS: MechanicsDefinition[] = [
  // -------------------------------------------------------------------------
  // Abilities
  {
    id: 'intimidate',
    covers: ['ability:intimidate'],
    note: 'Intimidate lowers the foe Attack on entry.',
    sides: { p1: [dummy('Gyarados', { ability: 'Intimidate' })], p2: [dummy('Machamp')] },
    actions: [m(0)],
    expect: [P('|-ability|p1a: Gyarados|Intimidate|boost'), P('|-unboost|p2a: Machamp|atk|1')],
  },
  {
    id: 'clear-body',
    covers: ['ability:clearbody'],
    note: 'Clear Body blocks Intimidate.',
    sides: {
      p1: [dummy('Gyarados', { ability: 'Intimidate' })],
      p2: [dummy('Metagross', { ability: 'Clear Body' })],
    },
    actions: [m(0)],
    expect: [P('|-fail|p2a: Metagross|unboost|[from] ability: Clear Body')],
    absent: [P('|-unboost|p2a: Metagross')],
  },
  {
    id: 'trace',
    covers: ['ability:trace'],
    note: 'Trace copies the foe ability on entry.',
    sides: {
      p1: [dummy('Gardevoir', { ability: 'Trace' })],
      p2: [dummy('Gyarados', { ability: 'Intimidate' })],
    },
    actions: [m(0)],
    expect: [
      /^\|-ability\|p1a: Gardevoir\|Intimidate\|.*\[from\] ability: Trace\|\[of\] p2a: Gyarados/,
    ],
  },
  {
    id: 'levitate',
    covers: ['ability:levitate'],
    note: 'Levitate: Ground moves miss.',
    sides: {
      p1: [dummy('Gengar', { ability: 'Levitate' })],
      p2: [mon('Rhydon', ['Earthquake'])],
    },
    actions: [m(0)],
    // Gen 3 prints a bare immunity; Ground is super effective on Poison, so only Levitate explains it.
    expect: [P('|move|p2a: Rhydon|Earthquake'), /^\|-immune\|p1a: Gengar$/],
  },
  {
    id: 'volt-absorb',
    covers: ['ability:voltabsorb', 'move:substitute', 'move:thunderbolt'],
    note: 'Volt Absorb heals 1/4 from Electric moves, or is immune at full HP.',
    sides: {
      p1: [mon('Jolteon', ['Substitute'], { ability: 'Volt Absorb' })],
      p2: [mon('Pikachu', ['Thunderbolt'])],
    },
    actions: [m(0), m(0)],
    expect: [
      P('|-start|p1a: Jolteon|Substitute'),
      P('|-heal|p1a: Jolteon|271/271|[from] ability: Volt Absorb'),
      P('|-immune|p1a: Jolteon|[from] ability: Volt Absorb'),
    ],
  },
  {
    id: 'water-absorb',
    covers: ['ability:waterabsorb', 'move:surf'],
    note: 'Water Absorb heals from Water moves.',
    sides: {
      p1: [mon('Lapras', ['Substitute'], { ability: 'Water Absorb' })],
      p2: [mon('Starmie', ['Surf'])],
    },
    actions: [m(0), m(0)],
    expect: [
      P('|-immune|p1a: Lapras|[from] ability: Water Absorb'),
      P('|-start|p1a: Lapras|Substitute'),
      /^\|-heal\|p1a: Lapras\|.*\[from\] ability: Water Absorb/,
    ],
  },
  {
    id: 'flash-fire',
    covers: ['ability:flashfire', 'move:flamethrower', 'move:fireblast'],
    note: 'Flash Fire: immune to Fire, then its own Fire moves are boosted.',
    sides: {
      p1: [mon('Houndoom', ['Fire Blast'], { ability: 'Flash Fire' })],
      p2: [mon('Charizard', ['Flamethrower'])],
    },
    actions: [m(0)],
    expect: [
      P('|move|p2a: Charizard|Flamethrower'),
      P('|-start|p1a: Houndoom|ability: Flash Fire'),
      P('|move|p1a: Houndoom|Fire Blast|p2a: Charizard'),
      P('|-damage|p2a: Charizard'),
    ],
  },
  {
    id: 'sand-stream',
    covers: ['ability:sandstream'],
    note: 'Sand Stream: permanent sandstorm, chip to non Rock/Ground/Steel.',
    sides: { p1: [dummy('Tyranitar', { ability: 'Sand Stream' })], p2: [dummy('Snorlax')] },
    actions: times(6, m(0)),
    expect: [
      P('|-weather|Sandstorm|[from] ability: Sand Stream|[of] p1a: Tyranitar'),
      P('|-weather|Sandstorm|[upkeep]'),
      P('|-damage|p2a: Snorlax|433/461|[from] Sandstorm'),
      P('|turn|7'),
    ],
    absent: [/^\|-damage\|p1a: Tyranitar.*Sandstorm/, P('|-weather|none')],
  },
  {
    id: 'swift-swim',
    covers: ['ability:swiftswim', 'move:raindance', 'move:icebeam'],
    note: 'Swift Swim doubles Speed in rain only.',
    sides: {
      p1: [mon('Kingdra', ['Rain Dance', 'Ice Beam'], { ability: 'Swift Swim' })],
      p2: [dummy('Jolteon')],
    },
    actions: [m(0), m(1)],
    expect: [
      P('|move|p2a: Jolteon|Splash'),
      P('|move|p1a: Kingdra|Rain Dance'),
      P('|-weather|RainDance'),
      P('|move|p1a: Kingdra|Ice Beam|p2a: Jolteon'),
      P('|move|p2a: Jolteon|Splash'),
    ],
  },
  {
    id: 'chlorophyll',
    covers: ['ability:chlorophyll', 'move:psychic'],
    note: 'Chlorophyll doubles Speed in sun; without sun it does nothing.',
    sides: {
      p1: [mon('Exeggutor', ['Psychic'], { ability: 'Chlorophyll' })],
      p2: [dummy('Starmie')],
      options: { startingWeather: 'sunnyday' },
    },
    variant: {
      p1: [mon('Exeggutor', ['Psychic'], { ability: 'Chlorophyll' })],
      p2: [dummy('Starmie')],
    },
    actions: [m(0)],
    expect: [P('|-weather|SunnyDay'), P('|move|p1a: Exeggutor|Psychic'), P('|move|p2a: Starmie')],
    check: (main, variant) =>
      fail(
        moveOrder(main, 1)[0] === 'p1a: Exeggutor' && moveOrder(variant!, 1)[0] === 'p2a: Starmie',
        'Exeggutor should outspeed only in sun',
      ),
  },
  {
    id: 'static',
    covers: ['ability:static', 'move:machpunch'],
    note: 'Static: 1/3 chance to paralyse on contact (Gen 3).',
    sides: { p1: [mon('Machamp', ['Mach Punch'])], p2: [dummy('Ampharos', { ability: 'Static' })] },
    actions: times(3, m(0)),
    expect: [P('|-status|p1a: Machamp|par|[from] ability: Static|[of] p2a: Ampharos')],
  },
  {
    id: 'effect-spore',
    covers: ['ability:effectspore', 'move:quickattack'],
    note: 'Effect Spore: 1 in 10 on contact to poison, paralyse or sleep.',
    sides: {
      p1: [mon('Snorlax', ['Quick Attack'])],
      p2: [dummy('Breloom', { ability: 'Effect Spore' })],
    },
    actions: times(3, m(0)),
    expect: [/^\|-status\|p1a: Snorlax\|(par|psn|slp)\|\[from\] ability: Effect Spore/],
  },
  {
    id: 'synchronize',
    covers: ['ability:synchronize', 'move:thunderwave'],
    note: 'Synchronize passes paralysis back.',
    sides: {
      p1: [dummy('Espeon', { ability: 'Synchronize' })],
      p2: [mon('Jolteon', ['Thunder Wave'])],
    },
    actions: [m(0)],
    expect: [
      P('|-status|p1a: Espeon|par'),
      P('|-status|p2a: Jolteon|par|[from] ability: Synchronize|[of] p1a: Espeon'),
    ],
  },
  {
    id: 'natural-cure',
    covers: ['ability:naturalcure', 'move:toxic'],
    note: 'Natural Cure cures status on switch-out.',
    sides: {
      p1: [dummy('Starmie', { ability: 'Natural Cure' }), dummy('Blissey')],
      p2: [mon('Gengar', ['Toxic'])],
    },
    actions: [m(0), sw(1)],
    expect: [P('|-status|p1a: Starmie|tox'), P('|-curestatus|p1a: Starmie|tox')],
  },
  {
    id: 'marvel-scale',
    covers: ['ability:marvelscale', 'move:bodyslam'],
    note: 'Marvel Scale: 1.5x Defense with a status (Body Slam paralysis here).',
    sides: {
      p1: [dummy('Milotic', { ability: 'Marvel Scale' })],
      p2: [mon('Snorlax', ['Body Slam'])],
    },
    actions: times(3, m(0)),
    expect: [P('|-status|p1a: Milotic|par')],
    absent: [NO_CRIT],
    check: (main) => {
      const damage = hpEvents(main.log).filter(
        (e) => e.who === 'p1a: Milotic' && e.kind === 'damage' && !e.from,
      );
      const clean = damage.filter((e) => !e.status).map((e) => e.amount);
      const statused = damage.filter((e) => e.status === 'par').map((e) => e.amount);
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      return fail(
        clean.length > 0 && statused.length > 0 && mean(statused) / mean(clean) <= 0.8,
        `Marvel Scale should cut damage (clean ${clean}, statused ${statused})`,
      );
    },
  },
  {
    id: 'guts',
    covers: ['ability:guts', 'move:rockslide'],
    note: 'Guts: 1.5x Attack with a status.',
    sides: {
      p1: [mon('Machamp', ['Rock Slide'], { ability: 'Guts' })],
      p2: [mon('Snorlax', ['Toxic'])],
    },
    actions: [m(0), m(0)],
    expect: [P('|-status|p1a: Machamp|tox')],
    absent: [NO_CRIT],
    check: (main) => {
      const [before, after] = hits(main, 'p2a: Snorlax');
      return fail(ratio(after, before) >= 1.25, `Guts boost missing (${before} -> ${after})`);
    },
  },
  {
    id: 'pure-power',
    covers: ['ability:purepower', 'move:brickbreak'],
    note: 'Pure Power doubles Attack.',
    sides: {
      p1: [mon('Medicham', ['Brick Break'], { ability: 'Pure Power' })],
      p2: [dummy('Snorlax')],
    },
    variant: {
      p1: [mon('Medicham', ['Brick Break'], { ability: 'Pressure' })],
      p2: [dummy('Snorlax')],
    },
    actions: [m(0)],
    expect: [P('|move|p1a: Medicham|Brick Break|p2a: Snorlax'), P('|-damage|p2a: Snorlax')],
    check: (main, variant) => {
      const r = ratio(hits(main, 'p2a: Snorlax')[0], hits(variant!, 'p2a: Snorlax')[0]);
      return fail(r >= 1.8 && r <= 2.1, `Pure Power ratio ${r}`);
    },
  },
  {
    id: 'rock-head',
    covers: ['ability:rockhead', 'move:doubleedge'],
    note: 'Rock Head: no Double-Edge recoil; without it, 1/3 recoil.',
    sides: {
      p1: [mon('Aerodactyl', ['Double-Edge'], { ability: 'Rock Head' })],
      p2: [dummy('Snorlax')],
    },
    variant: {
      p1: [mon('Aerodactyl', ['Double-Edge'], { ability: 'Pressure' })],
      p2: [dummy('Snorlax')],
    },
    actions: [m(0)],
    expect: [P('|move|p1a: Aerodactyl|Double-Edge|p2a: Snorlax'), P('|-damage|p2a: Snorlax')],
    absent: [/^\|-damage\|p1a: Aerodactyl\|.*\[from\] Recoil/],
    check: (_main, variant) =>
      fail(
        variant!.log.some((l) => /^\|-damage\|p1a: Aerodactyl\|.*\[from\] Recoil/.test(l)),
        'Double-Edge without Rock Head should recoil',
      ),
  },
  {
    id: 'inner-focus',
    covers: ['ability:innerfocus'],
    note: 'Inner Focus prevents flinching.',
    sides: {
      p1: [dummy('Dragonite', { ability: 'Inner Focus' })],
      p2: [mon('Medicham', ['Fake Out'])],
    },
    variant: {
      p1: [dummy('Dragonite', { ability: 'Pressure' })],
      p2: [mon('Medicham', ['Fake Out'])],
    },
    actions: [m(0)],
    expect: [P('|move|p2a: Medicham|Fake Out|p1a: Dragonite'), P('|move|p1a: Dragonite|Splash')],
    absent: [P('|cant|p1a: Dragonite|flinch')],
    check: (_main, variant) =>
      fail(
        variant!.log.includes('|cant|p1a: Dragonite|flinch'),
        'Without Inner Focus it should flinch',
      ),
  },
  {
    id: 'keen-eye',
    covers: ['ability:keeneye'],
    note: 'Keen Eye: accuracy cannot be lowered.',
    sides: {
      p1: [dummy('Skarmory', { ability: 'Keen Eye' })],
      p2: [mon('Sandslash', ['Sand Attack'])],
    },
    actions: [m(0)],
    expect: [P('|move|p2a: Sandslash|Sand Attack'), /^\|-fail\|p1a: Skarmory\|unboost.*Keen Eye/],
    absent: [P('|-unboost|p1a: Skarmory')],
  },
  {
    id: 'immunity',
    covers: ['ability:immunity'],
    note: 'Immunity: cannot be poisoned.',
    sides: { p1: [dummy('Snorlax', { ability: 'Immunity' })], p2: [mon('Gengar', ['Toxic'])] },
    actions: times(3, m(0)),
    expect: [
      P('|move|p2a: Gengar|Toxic|p1a: Snorlax'),
      /^\|-immune\|p1a: Snorlax\|\[from\] ability: Immunity/,
    ],
    absent: [P('|-status|p1a: Snorlax')],
  },
  {
    id: 'sturdy',
    covers: ['ability:sturdy'],
    note: 'Sturdy (Gen 3) only blocks one-hit KO moves.',
    sides: { p1: [dummy('Donphan', { ability: 'Sturdy' })], p2: [mon('Dugtrio', ['Fissure'])] },
    actions: times(3, m(0)),
    expect: [
      P('|move|p2a: Dugtrio|Fissure|p1a: Donphan'),
      /^\|-(immune|activate)\|p1a: Donphan.*Sturdy/,
    ],
    absent: [P('|faint|p1a: Donphan')],
  },
  {
    id: 'torrent',
    covers: ['ability:torrent'],
    note: 'Torrent: 1.5x Water moves at 1/3 HP or less.',
    sides: {
      p1: [mon('Blastoise', ['Surf'], { ability: 'Torrent' })],
      p2: [mon('Snorlax', ['Seismic Toss'])],
    },
    actions: times(3, m(0)),
    expect: [P('|-damage|p1a: Blastoise|99/299')],
    absent: [NO_CRIT],
    check: (main) => {
      const d = hits(main, 'p2a: Snorlax');
      return fail(ratio(d[2], d[0]) >= 1.25, `Torrent boost missing (${d})`);
    },
  },
  {
    id: 'blaze',
    covers: ['ability:blaze'],
    note: 'Blaze: 1.5x Fire moves at 1/3 HP or less.',
    sides: {
      p1: [mon('Charizard', ['Flamethrower'], { ability: 'Blaze' })],
      p2: [mon('Snorlax', ['Seismic Toss'])],
    },
    actions: times(3, m(0)),
    expect: [P('|-damage|p1a: Charizard|97/297')],
    absent: [NO_CRIT],
    check: (main) => {
      const d = hits(main, 'p2a: Snorlax');
      return fail(ratio(d[2], d[0]) >= 1.25, `Blaze boost missing (${d})`);
    },
  },
  {
    id: 'overgrow',
    covers: ['ability:overgrow', 'move:leafblade'],
    note: 'Overgrow: 1.5x Grass moves at 1/3 HP or less.',
    sides: {
      p1: [mon('Venusaur', ['Leaf Blade'], { ability: 'Overgrow' })],
      p2: [mon('Snorlax', ['Seismic Toss'])],
    },
    actions: times(4, m(0)),
    expect: [P('|-damage|p1a: Venusaur|1/301')],
    absent: [NO_CRIT],
    check: (main) => {
      const d = hits(main, 'p2a: Snorlax');
      return fail(ratio(d[3], d[0]) >= 1.25, `Overgrow boost missing (${d})`);
    },
  },
  {
    id: 'swarm',
    covers: ['ability:swarm'],
    note: 'Swarm: 1.5x Bug moves at 1/3 HP or less.',
    sides: {
      p1: [mon('Scizor', ['Silver Wind'], { ability: 'Swarm' })],
      p2: [mon('Snorlax', ['Seismic Toss'])],
    },
    actions: times(3, m(0)),
    expect: [P('|-damage|p1a: Scizor|81/281')],
    absent: [NO_CRIT, P('|-boost|p1a: Scizor')],
    check: (main) => {
      const d = hits(main, 'p2a: Snorlax');
      return fail(ratio(d[2], d[0]) >= 1.25, `Swarm boost missing (${d})`);
    },
  },

  // -------------------------------------------------------------------------
  // Items
  {
    id: 'leftovers',
    covers: ['item:leftovers', 'move:seismictoss'],
    note: 'Leftovers heals 1/16 each turn; Seismic Toss deals damage equal to level.',
    sides: {
      p1: [dummy('Snorlax', { item: 'Leftovers' })],
      p2: [mon('Machamp', ['Seismic Toss'])],
    },
    actions: [m(0)],
    expect: [
      P('|-damage|p1a: Snorlax|361/461'),
      P('|-heal|p1a: Snorlax|389/461|[from] item: Leftovers'),
    ],
  },
  {
    id: 'choice-band',
    covers: ['item:choiceband'],
    note: 'Choice Band: 1.5x Attack and locked into the first move.',
    sides: {
      p1: [mon('Aerodactyl', ['Rock Slide', 'Earthquake'], { item: 'Choice Band' })],
      p2: [dummy('Snorlax')],
    },
    variant: { p1: [mon('Aerodactyl', ['Rock Slide', 'Earthquake'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Aerodactyl|Rock Slide|p2a: Snorlax'), P('|-damage|p2a: Snorlax')],
    check: (main, variant) => {
      const r = ratio(hits(main, 'p2a: Snorlax')[0], hits(variant!, 'p2a: Snorlax')[0]);
      const locked = main.snapshots[0]!.moves;
      return (
        fail(r >= 1.4 && r <= 1.6, `Choice Band ratio ${r}`) ??
        fail(!locked[0]!.disabled && locked[1]!.disabled, 'Choice Band should lock the first move')
      );
    },
  },
  {
    id: 'light-ball',
    covers: ['item:lightball'],
    note: "Light Ball (Gen 3) doubles Pikachu's Sp. Atk only.",
    sides: {
      p1: [mon('Pikachu', ['Thunderbolt', 'Quick Attack'], { item: 'Light Ball' })],
      p2: [dummy('Snorlax')],
    },
    variant: { p1: [mon('Pikachu', ['Thunderbolt', 'Quick Attack'])], p2: [dummy('Snorlax')] },
    actions: [m(0), m(1)],
    expect: [P('|move|p1a: Pikachu|Thunderbolt'), P('|move|p1a: Pikachu|Quick Attack')],
    check: (main, variant) => {
      const a = hits(main, 'p2a: Snorlax');
      const b = hits(variant!, 'p2a: Snorlax');
      const special = ratio(a[0], b[0]);
      const physical = ratio(a[1], b[1]);
      return fail(
        special >= 1.8 && special <= 2.1 && physical > 0.95 && physical < 1.05,
        `Light Ball ratios special ${special}, physical ${physical}`,
      );
    },
  },
  ...(
    [
      ['charcoal', 'Charcoal', 'Arcanine', 'Flamethrower', 'item:charcoal'],
      ['magnet', 'Magnet', 'Jolteon', 'Thunderbolt', 'item:magnet'],
      ['miracle-seed', 'Miracle Seed', 'Sceptile', 'Leaf Blade', 'item:miracleseed'],
      ['twisted-spoon', 'Twisted Spoon', 'Alakazam', 'Psychic', 'item:twistedspoon'],
    ] as const
  ).map(([id, item, species, move, key]): MechanicsDefinition => ({
    id,
    covers: [key],
    note: `${item}: ${move} hits 1.1x as hard (Gen 3).`,
    sides: { p1: [mon(species, [move], { item })], p2: [dummy('Snorlax')] },
    variant: { p1: [mon(species, [move])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P(`|move|p1a: ${species}|${move}|p2a: Snorlax`), P('|-damage|p2a: Snorlax')],
    check: (main, variant) => {
      const r = ratio(hits(main, 'p2a: Snorlax')[0], hits(variant!, 'p2a: Snorlax')[0]);
      return fail(r >= 1.05 && r <= 1.15, `${item} ratio ${r}`);
    },
  })),
  {
    id: 'chesto-rest',
    covers: ['item:chestoberry', 'move:rest'],
    note: 'Rest heals and sleeps; Chesto Berry wakes it at once.',
    sides: {
      p1: [mon('Snorlax', ['Rest'], { item: 'Chesto Berry' })],
      p2: [mon('Machamp', ['Seismic Toss'])],
    },
    actions: [m(0)],
    expect: [
      P('|-status|p1a: Snorlax|slp|[from] move: Rest'),
      P('|-heal|p1a: Snorlax|461/461 slp|[silent]'),
      P('|-enditem|p1a: Snorlax|Chesto Berry|[eat]'),
      P('|-curestatus|p1a: Snorlax|slp|[msg]'),
    ],
  },
  {
    id: 'rest-sleep',
    covers: ['move:rest'],
    note: 'Rest without a berry sleeps for exactly two turns.',
    sides: { p1: [mon('Snorlax', ['Rest', 'Splash'])], p2: [mon('Machamp', ['Seismic Toss'])] },
    actions: [m(0), m(1), m(1), m(1)],
    expect: [
      P('|-status|p1a: Snorlax|slp|[from] move: Rest'),
      P('|cant|p1a: Snorlax|slp'),
      P('|cant|p1a: Snorlax|slp'),
      P('|-curestatus|p1a: Snorlax|slp|[msg]'),
    ],
  },
  {
    id: 'sitrus-berry',
    covers: ['item:sitrusberry'],
    note: 'Sitrus Berry (Gen 3) restores a flat 30 HP at half HP.',
    sides: {
      p1: [dummy('Snorlax', { item: 'Sitrus Berry' })],
      p2: [mon('Machamp', ['Seismic Toss'])],
    },
    actions: times(3, m(0)),
    expect: [P('|-enditem|p1a: Snorlax|Sitrus Berry|[eat]')],
    check: (main) => {
      const healed = heals(main, 'p1a: Snorlax', 'item: Sitrus Berry');
      return fail(healed.length === 1 && healed[0] === 30, `Sitrus healed ${healed}`);
    },
  },

  // -------------------------------------------------------------------------
  // Stat moves and field
  {
    id: 'boosting-moves',
    covers: ['move:dragondance', 'move:swordsdance', 'move:calmmind', 'move:agility'],
    note: 'Setup moves and the boost display.',
    sides: {
      p1: [mon('Mew', ['Dragon Dance', 'Swords Dance', 'Calm Mind', 'Agility'])],
      p2: [dummy('Blissey')],
    },
    actions: [m(0), m(1), m(2), m(3), m(1), m(1), m(1)],
    expect: [
      P('|-boost|p1a: Mew|atk|1'),
      P('|-boost|p1a: Mew|spe|1'),
      P('|-boost|p1a: Mew|atk|2'),
      P('|-boost|p1a: Mew|spa|1'),
      P('|-boost|p1a: Mew|spd|1'),
      P('|-boost|p1a: Mew|spe|2'),
      P('|-boost|p1a: Mew|atk|0'),
    ],
  },
  {
    id: 'bulk-up-curse-haze',
    covers: ['move:bulkup', 'move:curse', 'move:haze'],
    note: 'Bulk Up, non-Ghost Curse, and Haze clearing every boost.',
    sides: { p1: [mon('Snorlax', ['Bulk Up', 'Curse', 'Haze'])], p2: [dummy('Blissey')] },
    actions: [m(0), m(1), m(2)],
    expect: [
      P('|-boost|p1a: Snorlax|atk|1'),
      P('|-boost|p1a: Snorlax|def|1'),
      P('|-unboost|p1a: Snorlax|spe|1'),
      P('|move|p1a: Snorlax|Haze'),
      P('|-clearallboost'),
    ],
  },
  {
    id: 'curse-ghost',
    covers: ['move:curse'],
    note: 'Ghost Curse: halves the user, then 1/4 damage each turn.',
    sides: { p1: [mon('Gengar', ['Curse', 'Splash'])], p2: [dummy('Blissey')] },
    actions: [m(0), m(1)],
    expect: [
      P('|-start|p2a: Blissey|Curse|[of] p1a: Gengar'),
      P('|-damage|p1a: Gengar|131/261'),
      P('|-damage|p2a: Blissey|489/651|[from] Curse'),
    ],
  },
  {
    id: 'protect',
    covers: ['move:protect'],
    note: 'Protect blocks; repeated use may fail.',
    sides: { p1: [mon('Snorlax', ['Protect'])], p2: [mon('Machamp', ['Cross Chop'])] },
    actions: times(3, m(0)),
    expect: [
      P('|-singleturn|p1a: Snorlax|Protect'),
      P('|-activate|p1a: Snorlax|Protect'),
      P('|-fail|p1a: Snorlax'),
    ],
  },
  {
    id: 'substitute',
    covers: ['move:substitute'],
    note: 'Substitute takes hits until it breaks.',
    sides: {
      p1: [mon('Snorlax', ['Substitute', 'Splash'])],
      p2: [mon('Jolteon', ['Thunderbolt'])],
    },
    actions: [m(0), m(1), m(1)],
    expect: [
      P('|-start|p1a: Snorlax|Substitute'),
      P('|-activate|p1a: Snorlax|Substitute|[damage]'),
      P('|-end|p1a: Snorlax|Substitute'),
    ],
  },
  {
    id: 'reflect-brick-break',
    covers: ['move:reflect', 'move:brickbreak'],
    note: 'Reflect is set; Brick Break shatters it.',
    sides: { p1: [mon('Machamp', ['Brick Break'])], p2: [mon('Snorlax', ['Reflect'])] },
    actions: [m(0), m(0)],
    expect: [P('|-sidestart|p2: Opponent|Reflect'), P('|-sideend|p2: Opponent|Reflect')],
  },
  {
    id: 'light-screen',
    covers: ['move:lightscreen'],
    note: 'Light Screen lasts five turns.',
    sides: { p1: [mon('Mew', ['Light Screen', 'Splash'])], p2: [dummy('Blissey')] },
    actions: [m(0), ...times(5, m(1))],
    expect: [
      /^\|-sidestart\|p1: Player\|(move: )?Light Screen/,
      /^\|-sideend\|p1: Player\|(move: )?Light Screen/,
    ],
  },
  {
    id: 'spikes-roar-rapid-spin',
    covers: ['move:spikes', 'move:roar', 'move:rapidspin'],
    note: 'Spikes hurt on switch-in, Roar drags, Rapid Spin clears.',
    sides: {
      p1: [mon('Skarmory', ['Spikes', 'Roar'])],
      p2: [dummy('Snorlax'), mon('Blastoise', ['Rapid Spin'])],
    },
    actions: [m(0), m(1), m(0)],
    expect: [
      P('|-sidestart|p2: Opponent|Spikes'),
      P('|drag|p2a: Blastoise'),
      P('|-damage|p2a: Blastoise|262/299|[from] Spikes'),
      P('|-sideend|p2: Opponent|Spikes|[from] move: Rapid Spin|[of] p2a: Blastoise'),
    ],
  },
  {
    id: 'pursuit',
    covers: ['move:pursuit'],
    note: 'Pursuit hits a switching target first, with doubled power.',
    sides: {
      p1: [dummy('Gengar'), dummy('Snorlax')],
      p2: [mon('Tyranitar', ['Pursuit'], { ability: 'Pressure' })],
    },
    actions: [sw(1)],
    expect: [
      P('|-activate|p1a: Gengar|move: Pursuit'),
      P('|move|p2a: Tyranitar|Pursuit|p1a: Gengar|[from] Pursuit'),
      P('|-damage|p1a: Gengar'),
      P('|switch|p1a: Snorlax'),
    ],
  },
  {
    id: 'focus-punch',
    covers: ['move:focuspunch'],
    note: 'Focus Punch fails if the user is hit first, otherwise lands.',
    sides: { p1: [mon('Breloom', ['Focus Punch'])], p2: [mon('Snorlax', ['Tackle', 'Splash'])] },
    actions: times(3, m(0)),
    expect: [
      P('|-singleturn|p1a: Breloom|move: Focus Punch'),
      P('|cant|p1a: Breloom|Focus Punch|Focus Punch'),
      /^\|move\|p1a: Breloom\|Focus Punch\|p2a: Snorlax$/,
    ],
  },
  {
    id: 'fake-out',
    covers: ['move:fakeout'],
    note: 'Fake Out flinches on the first turn out only.',
    sides: { p1: [mon('Medicham', ['Fake Out'])], p2: [dummy('Snorlax')] },
    actions: [m(0), m(0)],
    expect: [
      P('|cant|p2a: Snorlax|flinch'),
      P('|move|p1a: Medicham|Fake Out|p2a: Snorlax'),
      /^\|(-fail|-hint)\|/,
    ],
  },
  {
    id: 'leech-seed',
    covers: ['move:leechseed', 'move:gigadrain'],
    note: 'Leech Seed drains 1/8 per turn; Giga Drain heals half the damage.',
    sides: {
      p1: [mon('Sceptile', ['Leech Seed', 'Giga Drain'])],
      p2: [mon('Snorlax', ['Seismic Toss'])],
    },
    actions: [m(0), m(1)],
    expect: [
      P('|-start|p2a: Snorlax|move: Leech Seed'),
      P('|-damage|p2a: Snorlax|404/461|[from] Leech Seed|[of] p1a: Sceptile'),
      /^\|-heal\|p1a: Sceptile\|.*\[from\] drain\|\[of\] p2a: Snorlax/,
    ],
  },
  {
    id: 'leech-seed-grass',
    covers: ['move:leechseed'],
    note: 'Grass types are immune to Leech Seed.',
    sides: { p1: [mon('Sceptile', ['Leech Seed'])], p2: [dummy('Venusaur')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Sceptile|Leech Seed|p2a: Venusaur'), P('|-immune|p2a: Venusaur')],
  },
  {
    id: 'spore-sleep',
    covers: ['move:spore'],
    note: 'Sleep lasts 2-5 turns in Gen 3 (1-4 turns unable to move).',
    sides: { p1: [mon('Breloom', ['Spore', 'Splash'])], p2: [dummy('Blissey')] },
    actions: [m(0), ...times(6, m(1))],
    expect: [
      P('|-status|p2a: Blissey|slp|[from] move: Spore'),
      P('|cant|p2a: Blissey|slp'),
      P('|-curestatus|p2a: Blissey|slp|[msg]'),
    ],
    check: (main) => {
      const asleep = main.log.filter((l) => l === '|cant|p2a: Blissey|slp').length;
      return fail(asleep >= 1 && asleep <= 4, `slept ${asleep} turns`);
    },
  },
  {
    id: 'hypnosis',
    covers: ['move:hypnosis'],
    note: 'Hypnosis puts the target to sleep (60% accurate).',
    sides: { p1: [mon('Gengar', ['Hypnosis'])], p2: [dummy('Blissey')] },
    actions: [m(0)],
    expect: [P('|-status|p2a: Blissey|slp|[from] move: Hypnosis')],
  },
  {
    id: 'sleep-powder',
    covers: ['move:sleeppowder'],
    note: 'Sleep Powder puts the target to sleep (75% accurate).',
    sides: { p1: [mon('Venusaur', ['Sleep Powder'])], p2: [dummy('Blissey')] },
    actions: [m(0)],
    expect: [P('|-status|p2a: Blissey|slp|[from] move: Sleep Powder')],
  },
  {
    id: 'confuse-ray',
    covers: ['move:confuseray'],
    note: 'Confusion: may hit itself, then snaps out.',
    sides: { p1: [mon('Gengar', ['Confuse Ray', 'Splash'])], p2: [dummy('Blissey')] },
    actions: [m(0), ...times(5, m(1))],
    expect: [
      P('|-start|p2a: Blissey|confusion'),
      P('|-activate|p2a: Blissey|confusion'),
      /^\|-damage\|p2a: Blissey\|.*\[from\] confusion/,
      P('|-end|p2a: Blissey|confusion'),
    ],
  },
  {
    id: 'paralysis',
    covers: ['move:thunderwave'],
    note: 'Paralysis quarters Speed (Gen 3) and may stop a move.',
    sides: { p1: [mon('Jolteon', ['Splash'])], p2: [mon('Machamp', ['Thunder Wave'])] },
    actions: times(4, m(0)),
    expect: [
      P('|move|p1a: Jolteon|Splash'),
      P('|-status|p1a: Jolteon|par'),
      P('|move|p2a: Machamp|Thunder Wave'),
      P('|-fail|p1a: Jolteon|par'),
      P('|cant|p1a: Jolteon|par'),
    ],
    check: (main) =>
      fail(moveOrder(main, 2)[0] === 'p2a: Machamp', 'paralysed Jolteon should move last'),
  },
  {
    id: 'toxic-escalation',
    covers: ['move:toxic'],
    note: 'Toxic damage grows each turn.',
    sides: {
      p1: [mon('Gengar', ['Toxic', 'Splash'])],
      p2: [dummy('Snorlax', { ability: 'Thick Fat' })],
    },
    actions: [m(0), m(1), m(1)],
    expect: [P('|-status|p2a: Snorlax|tox'), /\[from\] psn/, /\[from\] psn/, /\[from\] psn/],
    check: (main) => {
      const ticks = hpEvents(main.log).filter((e) => e.who === 'p2a: Snorlax' && e.from === 'psn');
      const amounts = ticks.map((t) => t.amount);
      return fail(
        amounts.every((a, i) => i === 0 || a > amounts[i - 1]!),
        `toxic ${amounts}`,
      );
    },
  },
  {
    id: 'burn',
    covers: ['move:fireblast'],
    note: 'Burn halves Attack and chips 1/8 each turn.',
    sides: {
      p1: [mon('Machamp', ['Rock Slide'], { ability: 'Pressure' })],
      p2: [mon('Snorlax', ['Fire Blast'])],
    },
    actions: [m(0), m(0)],
    expect: [P('|-status|p1a: Machamp|brn'), /^\|-damage\|p1a: Machamp\|.*\[from\] brn/],
    absent: [NO_CRIT],
    check: (main) => {
      const [before, after] = hits(main, 'p2a: Snorlax');
      return fail(ratio(after, before) <= 0.62, `burn should halve damage (${before} -> ${after})`);
    },
  },
  {
    id: 'freeze',
    covers: ['move:icebeam'],
    note: 'Freeze: 10% from Ice Beam; thaws at random (20% a turn in Gen 3).',
    sides: { p1: [mon('Lapras', ['Ice Beam', 'Splash'])], p2: [dummy('Snorlax')] },
    actions: [m(0), ...times(6, m(1))],
    expect: [
      P('|-status|p2a: Snorlax|frz'),
      P('|cant|p2a: Snorlax|frz'),
      P('|-curestatus|p2a: Snorlax|frz|[msg]'),
    ],
  },
  {
    id: 'explosion-draw',
    covers: ['move:explosion'],
    note: 'Explosion faints the user; both last Pokémon down is a draw.',
    sides: { p1: [mon('Steelix', ['Explosion'])], p2: [dummy('Pikachu')] },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Steelix|Explosion'),
      P('|faint|p1a: Steelix'),
      P('|faint|p2a: Pikachu'),
      P('|tie'),
    ],
  },
  {
    id: 'priority',
    covers: ['move:quickattack', 'move:extremespeed', 'move:machpunch'],
    note: 'Priority moves go before a faster foe.',
    sides: {
      p1: [mon('Snorlax', ['Quick Attack', 'Extreme Speed', 'Mach Punch'])],
      p2: [dummy('Jolteon')],
    },
    actions: [m(0), m(1), m(2)],
    expect: [
      P('|move|p1a: Snorlax|Quick Attack'),
      P('|move|p1a: Snorlax|Extreme Speed'),
      P('|move|p1a: Snorlax|Mach Punch'),
    ],
    check: (main) =>
      fail(
        [1, 2, 3].every((s) => moveOrder(main, s)[0] === 'p1a: Snorlax'),
        'priority should move first',
      ),
  },
  {
    id: 'never-miss',
    covers: ['move:aerialace', 'move:feintattack'],
    note: 'Aerial Ace and Feint Attack ignore evasion.',
    sides: {
      p1: [mon('Mew', ['Aerial Ace', 'Feint Attack'])],
      p2: [mon('Gengar', ['Double Team'])],
    },
    actions: [m(0), m(1), m(0), m(1)],
    expect: [
      P('|-boost|p2a: Gengar|evasion|1'),
      P('|move|p1a: Mew|Aerial Ace'),
      P('|move|p1a: Mew|Feint Attack'),
    ],
    absent: [P('|-miss|p1a: Mew')],
  },
  {
    id: 'accuracy-miss',
    covers: ['move:hydropump', 'move:megahorn'],
    note: 'Hydro Pump (80%) and Megahorn (85%) can miss.',
    sides: { p1: [mon('Mew', ['Hydro Pump', 'Megahorn'])], p2: [dummy('Blissey')] },
    actions: [m(0), m(1)],
    expect: [
      /^\|move\|p1a: Mew\|Hydro Pump\|p2a: Blissey\|\[miss\]/,
      P('|-miss|p1a: Mew|p2a: Blissey'),
      /^\|move\|p1a: Mew\|Megahorn\|p2a: Blissey$/,
    ],
  },
  {
    id: 'struggle',
    covers: ['move:struggle'],
    note: 'With no PP left, the only option is Struggle (recoil).',
    sides: { p1: [mon('Mew', ['Fire Blast'], { level: 5 })], p2: [dummy('Blissey')] },
    actions: times(9, m(0)),
    expect: [P('|move|p1a: Mew|Struggle|p2a: Blissey'), /^\|-damage\|p1a: Mew\|.*\[from\] Recoil/],
  },
  {
    id: 'healing-moves',
    covers: ['move:recover', 'move:softboiled'],
    note: 'Recover and Soft-Boiled heal half max HP.',
    sides: {
      p1: [mon('Blissey', ['Splash', 'Soft-Boiled', 'Recover'])],
      p2: [mon('Machamp', ['Seismic Toss'])],
    },
    actions: [m(0), m(0), m(0), m(0), m(1), m(0), m(0), m(0), m(2)],
    expect: [P('|move|p1a: Blissey|Soft-Boiled'), P('|move|p1a: Blissey|Recover')],
    check: (main) => {
      const healed = heals(main, 'p1a: Blissey', '');
      return fail(
        healed.length === 2 && healed.every((h) => h === 326 || h === 325),
        `healed ${healed}`,
      );
    },
  },
  {
    id: 'moonlight-sand',
    covers: ['move:moonlight'],
    note: 'Moonlight heals only 1/4 in a sandstorm (Gen 3).',
    sides: {
      p1: [mon('Umbreon', ['Splash', 'Moonlight'])],
      p2: [mon('Tyranitar', ['Seismic Toss'], { ability: 'Sand Stream' })],
    },
    actions: [m(0), m(1)],
    expect: [P('|move|p1a: Umbreon|Moonlight')],
    check: (main) => {
      const healed = heals(main, 'p1a: Umbreon', '');
      return fail(
        healed.length === 1 && Math.abs(healed[0]! - 331 / 4) <= 1,
        `Moonlight healed ${healed} (want 1/4 of 331)`,
      );
    },
  },
  {
    id: 'morning-sun',
    covers: ['move:morningsun'],
    note: 'Morning Sun heals 2/3 in sun.',
    sides: {
      p1: [mon('Exeggutor', ['Splash', 'Morning Sun'])],
      p2: [mon('Jolteon', ['Seismic Toss'])],
      options: { startingWeather: 'sunnyday' },
    },
    actions: [m(0), m(0), m(1)],
    expect: [P('|move|p1a: Exeggutor|Morning Sun')],
    check: (main) => {
      const healed = heals(main, 'p1a: Exeggutor', '');
      return fail(
        healed.length === 1 && Math.abs(healed[0]! - 220) <= 1,
        `Morning Sun healed ${healed}`,
      );
    },
  },

  // -------------------------------------------------------------------------
  // Secondary effects (seeded so the effect fires)
  ...(
    [
      ['dragon-breath', 'Dragon Breath', /^\|-status\|p2a: Snorlax\|par$/, 'move:dragonbreath'],
      ['sludge-bomb', 'Sludge Bomb', /^\|-status\|p2a: Snorlax\|psn$/, 'move:sludgebomb'],
      ['crunch', 'Crunch', /^\|-unboost\|p2a: Snorlax\|spd\|1$/, 'move:crunch'],
      ['psychic-drop', 'Psychic', /^\|-unboost\|p2a: Snorlax\|spd\|1$/, 'move:psychic'],
      ['iron-tail', 'Iron Tail', /^\|-unboost\|p2a: Snorlax\|def\|1$/, 'move:irontail'],
      ['steel-wing', 'Steel Wing', /^\|-boost\|p1a: Mew\|def\|1$/, 'move:steelwing'],
      ['meteor-mash', 'Meteor Mash', /^\|-boost\|p1a: Mew\|atk\|1$/, 'move:meteormash'],
      ['silver-wind', 'Silver Wind', /^\|-boost\|p1a: Mew\|spe\|1$/, 'move:silverwind'],
      ['rock-slide-flinch', 'Rock Slide', /^\|cant\|p2a: Snorlax\|flinch$/, 'move:rockslide'],
      ['thunderbolt-par', 'Thunderbolt', /^\|-status\|p2a: Snorlax\|par$/, 'move:thunderbolt'],
    ] as const
  ).map(([id, move, effect, key]): MechanicsDefinition => ({
    id,
    covers: [key],
    note: `${move} secondary effect.`,
    // Thick Fat, not Snorlax's default Immunity, so poison can land.
    sides: { p1: [mon('Mew', [move])], p2: [dummy('Snorlax', { ability: 'Thick Fat' })] },
    actions: times(3, m(0)),
    expect: [P(`|move|p1a: Mew|${move}|p2a: Snorlax`), effect],
  })),
  {
    id: 'shadow-ball',
    covers: ['move:shadowball'],
    note: 'Shadow Ball can lower Sp. Def; Normal types are immune.',
    sides: { p1: [mon('Mew', ['Shadow Ball'])], p2: [dummy('Starmie'), dummy('Snorlax')] },
    actions: times(3, m(0)),
    expect: [P('|move|p1a: Mew|Shadow Ball|p2a: Starmie'), /^\|-unboost\|p2a: Starmie\|spd\|1$/],
  },
  {
    id: 'plain-attacks',
    covers: [
      'move:crosschop',
      'move:drillpeck',
      'move:earthquake',
      'move:skyuppercut',
      'move:dragonclaw',
      'move:thunderpunch',
      'move:firepunch',
      'move:icepunch',
    ],
    note: 'Damaging moves with no special effect in this setup.',
    sides: {
      p1: [
        mon('Mew', ['Cross Chop', 'Drill Peck', 'Earthquake', 'Sky Uppercut']),
        mon('Mewtwo', ['Dragon Claw', 'Thunder Punch', 'Fire Punch', 'Ice Punch']),
      ],
      p2: [dummy('Blissey'), dummy('Snorlax'), dummy('Skarmory')],
    },
    actions: [m(0), m(1), m(2), m(3), sw(1), m(0), m(1), m(2), m(3)],
    expect: [
      P('|move|p1a: Mew|Cross Chop'),
      P('|move|p1a: Mew|Drill Peck'),
      P('|move|p1a: Mew|Earthquake'),
      P('|move|p1a: Mew|Sky Uppercut'),
      P('|move|p1a: Mewtwo|Dragon Claw'),
      P('|move|p1a: Mewtwo|Thunder Punch'),
      P('|move|p1a: Mewtwo|Fire Punch'),
      P('|move|p1a: Mewtwo|Ice Punch'),
    ],
    absent: [P('|-miss|p1a: Mew')],
  },
];

/** Every pinned fixture: Gen 3 (launch) plus the v2 generations. */
export const MECHANICS: MechanicsDefinition[] = [
  ...GEN3_MECHANICS,
  ...GEN1_MECHANICS,
  ...GEN2_MECHANICS,
  ...GEN4_MECHANICS,
  ...createGen5Mechanics(),
  ...createGen6Mechanics(),
  ...createGen7Mechanics(),
  ...createGen8Mechanics(),
  ...createGen9Mechanics([...GEN4_MECHANICS, ...GEN3_MECHANICS]),
  ...createGen9PaldeaMechanics(),
  GEN4_OVERGROW,
];
