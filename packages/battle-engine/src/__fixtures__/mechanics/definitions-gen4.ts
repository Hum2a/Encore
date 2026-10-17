/**
 * Gen 4 mechanics fixtures (test-only, v2): every ability, item and move the
 * Gen 4 content uses (`gen4/<kind>:<id>` coverage keys), on the simulator's
 * gen4 ruleset, where each move carries its own physical or special category.
 * Seeds are pinned in goldens.json by
 * `npm run summit:mechanics -- --update --only=<ids>`. Sets with no EVs have
 * 31 IVs and 0 EVs, so level-100 max HP is 2 x base + 141.
 */
import type { Action, BattleSet } from '../../types.js';
import { hits, hpEvents, moveOrder, ratio, type MechanicsDefinition } from './harness.js';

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

const gen4 = (definition: Omit<MechanicsDefinition, 'ruleset'>): MechanicsDefinition => ({
  ruleset: 'gen4',
  ...definition,
});
const damage = (who: string) => P(`|-damage|${who}|`);
const superEffective = (who: string) => P(`|-supereffective|${who}`);
const status = (who: string, code: string) =>
  new RegExp(`^\\|-status\\|${who.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\|${code}`);

/** One move from p1 onto a dummy, with extra lines that must follow. */
function hit(
  key: string,
  move: string,
  user: BattleSet,
  target: BattleSet,
  note: string,
  extra: RegExp[] = [],
  covers: string[] = [],
): MechanicsDefinition {
  return gen4({
    id: `gen4-${key}`,
    covers: [`gen4/move:${key}`, ...covers],
    note,
    sides: { p1: [user], p2: [target] },
    actions: [m(0)],
    expect: [P(`|move|p1a: ${user.species}|${move}|p2a: ${target.species}`), ...extra],
  });
}

export const GEN4_MECHANICS: MechanicsDefinition[] = [
  // -------------------------------------------------------------------------
  // The physical/special split (Gen 4)
  gen4({
    id: 'gen4-shadowball',
    covers: ['gen4/move:shadowball'],
    note: 'Shadow Ball is special from Gen 4: it follows Sp. Atk, not Attack.',
    sides: { p1: [mon('Gengar', ['Shadow Ball'], { nature: 'Modest' })], p2: [dummy('Swampert')] },
    variant: {
      p1: [mon('Gengar', ['Shadow Ball'], { nature: 'Adamant' })],
      p2: [dummy('Swampert')],
    },
    actions: [m(0)],
    expect: [P('|move|p1a: Gengar|Shadow Ball|p2a: Swampert'), damage('p2a: Swampert')],
    absent: [NO_CRIT],
    check: (main, variant) => {
      const r = ratio(hits(main, 'p2a: Swampert')[0], hits(variant!, 'p2a: Swampert')[0]);
      return fail(r >= 1.15, `Shadow Ball should scale with Sp. Atk (ratio ${r})`);
    },
  }),

  // -------------------------------------------------------------------------
  // Abilities
  gen4({
    id: 'gen4-intimidate',
    covers: ['gen4/ability:intimidate', 'gen4/ability:clearbody', 'gen4/move:waterfall'],
    note: 'Intimidate on entry, blocked by Clear Body; Waterfall may flinch.',
    sides: {
      p1: [mon('Gyarados', ['Waterfall'], { ability: 'Intimidate' })],
      p2: [dummy('Metagross', { ability: 'Clear Body' })],
    },
    actions: [m(0)],
    expect: [
      P('|-ability|p1a: Gyarados|Intimidate|boost'),
      P('|-fail|p2a: Metagross|unboost|[from] ability: Clear Body'),
      P('|move|p1a: Gyarados|Waterfall|p2a: Metagross'),
      damage('p2a: Metagross'),
      P('|cant|p2a: Metagross|flinch'),
    ],
  }),
  gen4({
    id: 'gen4-levitate',
    covers: ['gen4/ability:levitate', 'gen4/move:earthquake'],
    note: 'Levitate: Earthquake does not touch Gengar.',
    sides: {
      p1: [dummy('Gengar', { ability: 'Levitate' })],
      p2: [mon('Swampert', ['Earthquake'])],
    },
    actions: [m(0)],
    expect: [P('|move|p2a: Swampert|Earthquake|p1a: Gengar'), /^\|-immune\|p1a: Gengar/],
  }),
  gen4({
    id: 'gen4-natural-cure',
    covers: ['gen4/ability:naturalcure', 'gen4/move:thunderwave'],
    note: 'Natural Cure cures status on switch-out; Thunder Wave paralyses.',
    sides: {
      p1: [dummy('Starmie', { ability: 'Natural Cure' }), dummy('Blissey')],
      p2: [mon('Jolteon', ['Thunder Wave'])],
    },
    actions: [m(0), sw(1)],
    expect: [status('p1a: Starmie', 'par'), P('|-curestatus|p1a: Starmie|par')],
  }),
  gen4({
    id: 'gen4-pressure',
    covers: ['gen4/ability:pressure', 'gen4/move:iceshard'],
    note: 'Pressure is announced on entry; Ice Shard goes first against a faster foe.',
    sides: { p1: [mon('Weavile', ['Ice Shard'], { ability: 'Pressure' })], p2: [dummy('Jolteon')] },
    actions: [m(0)],
    expect: [P('|-ability|p1a: Weavile|Pressure'), P('|move|p1a: Weavile|Ice Shard|p2a: Jolteon')],
    check: (main) => fail(moveOrder(main, 1)[0] === 'p1a: Weavile', 'Ice Shard should move first'),
  }),
  gen4({
    id: 'gen4-sand-stream',
    covers: ['gen4/ability:sandstream', 'gen4/move:crunch'],
    note: 'Sand Stream starts a sandstorm; Gen 4 Crunch may lower Defense.',
    sides: {
      p1: [mon('Tyranitar', ['Crunch'], { ability: 'Sand Stream' })],
      p2: [dummy('Blissey')],
    },
    actions: [m(0)],
    expect: [
      P('|-weather|Sandstorm|[from] ability: Sand Stream|[of] p1a: Tyranitar'),
      P('|move|p1a: Tyranitar|Crunch|p2a: Blissey'),
      P('|-unboost|p2a: Blissey|def|1'),
      P('|-weather|Sandstorm|[upkeep]'),
      P('|-damage|p2a: Blissey|'),
    ],
  }),
  gen4({
    id: 'gen4-sand-veil',
    covers: ['gen4/ability:sandveil'],
    note: 'Sand Veil: a 100% accurate move can miss Garchomp in a sandstorm.',
    sides: {
      p1: [mon('Tyranitar', ['Crunch'], { ability: 'Sand Stream' })],
      p2: [dummy('Garchomp', { ability: 'Sand Veil' })],
    },
    actions: times(3, m(0)),
    expect: [
      P('|move|p1a: Tyranitar|Crunch|p2a: Garchomp'),
      P('|-miss|p1a: Tyranitar|p2a: Garchomp'),
    ],
  }),
  gen4({
    id: 'gen4-snow-warning',
    covers: ['gen4/ability:snowwarning', 'gen4/move:blizzard'],
    note: 'Snow Warning brings hail, and Blizzard never misses in hail (it misses without).',
    sides: {
      p1: [mon('Abomasnow', ['Blizzard'], { ability: 'Snow Warning' })],
      p2: [dummy('Blissey')],
    },
    variant: {
      p1: [mon('Abomasnow', ['Blizzard'], { ability: 'Soundproof' })],
      p2: [dummy('Blissey')],
    },
    actions: times(3, m(0)),
    expect: [
      P('|-weather|Hail|[from] ability: Snow Warning|[of] p1a: Abomasnow'),
      P('|move|p1a: Abomasnow|Blizzard|p2a: Blissey'),
      damage('p2a: Blissey'),
    ],
    absent: [P('|-miss|')],
    check: (_main, variant) =>
      fail(
        Boolean(variant?.log.some((l) => l.startsWith('|-miss|'))),
        'Blizzard never missed without hail',
      ),
  }),
  gen4({
    id: 'gen4-motor-drive',
    covers: ['gen4/ability:motordrive', 'gen4/move:icepunch'],
    note: 'Motor Drive: an Electric move raises Speed instead of hurting.',
    sides: {
      p1: [mon('Electivire', ['Ice Punch'], { ability: 'Motor Drive' })],
      p2: [mon('Jolteon', ['Thunderbolt'])],
    },
    actions: [m(0)],
    expect: [
      P('|move|p2a: Jolteon|Thunderbolt|p1a: Electivire'),
      P('|-ability|p1a: Electivire|Motor Drive|boost'),
      P('|-boost|p1a: Electivire|spe|1'),
      P('|move|p1a: Electivire|Ice Punch|p2a: Jolteon'),
    ],
  }),
  gen4({
    id: 'gen4-poison-heal',
    covers: ['gen4/ability:poisonheal', 'gen4/item:toxicorb', 'gen4/move:seedbomb'],
    note: 'Toxic Orb badly poisons Breloom, and Poison Heal turns it into healing.',
    sides: {
      p1: [mon('Breloom', ['Seed Bomb'], { item: 'Toxic Orb', ability: 'Poison Heal' })],
      p2: [mon('Snorlax', ['Seismic Toss'])],
    },
    actions: times(2, m(0)),
    expect: [
      P('|move|p1a: Breloom|Seed Bomb|p2a: Snorlax'),
      P('|-status|p1a: Breloom|tox|[from] item: Toxic Orb'),
      /^\|-heal\|p1a: Breloom\|.*\[from\] ability: Poison Heal/,
    ],
  }),
  gen4({
    id: 'gen4-technician',
    covers: ['gen4/ability:technician', 'gen4/move:bulletpunch'],
    note: 'Technician: 1.5x for moves of 60 power or less (Bullet Punch).',
    sides: {
      p1: [mon('Scizor', ['Bullet Punch'], { ability: 'Technician' })],
      p2: [dummy('Snorlax')],
    },
    variant: {
      p1: [mon('Scizor', ['Bullet Punch'], { ability: 'Swarm' })],
      p2: [dummy('Snorlax')],
    },
    actions: [m(0)],
    expect: [P('|move|p1a: Scizor|Bullet Punch|p2a: Snorlax'), damage('p2a: Snorlax')],
    absent: [NO_CRIT],
    check: (main, variant) => {
      const r = ratio(hits(main, 'p2a: Snorlax')[0], hits(variant!, 'p2a: Snorlax')[0]);
      return fail(r >= 1.4 && r <= 1.6, `Technician ratio ${r}`);
    },
  }),
  gen4({
    id: 'gen4-serene-grace',
    covers: ['gen4/ability:serenegrace', 'gen4/move:airslash'],
    note: 'Serene Grace doubles Air Slash flinches.',
    sides: {
      p1: [mon('Togekiss', ['Air Slash'], { ability: 'Serene Grace' })],
      p2: [mon('Blissey', ['Seismic Toss'])],
    },
    actions: [m(0)],
    expect: [P('|move|p1a: Togekiss|Air Slash|p2a: Blissey'), P('|cant|p2a: Blissey|flinch')],
  }),
  gen4({
    id: 'gen4-adaptability',
    covers: ['gen4/ability:adaptability', 'gen4/move:triattack'],
    note: 'Adaptability: same-type moves get 2x instead of 1.5x.',
    sides: {
      p1: [mon('Porygon-Z', ['Tri Attack'], { ability: 'Adaptability' })],
      p2: [dummy('Snorlax')],
    },
    variant: {
      p1: [mon('Porygon-Z', ['Tri Attack'], { ability: 'Download' })],
      p2: [dummy('Snorlax')],
    },
    actions: [m(0)],
    expect: [P('|move|p1a: Porygon-Z|Tri Attack|p2a: Snorlax'), damage('p2a: Snorlax')],
    absent: [NO_CRIT],
    check: (main, variant) => {
      const r = ratio(hits(main, 'p2a: Snorlax')[0], hits(variant!, 'p2a: Snorlax')[0]);
      return fail(r >= 1.25 && r <= 1.42, `Adaptability ratio ${r}`);
    },
  }),
  gen4({
    id: 'gen4-super-luck',
    covers: ['gen4/ability:superluck', 'gen4/move:nightslash'],
    note: 'Super Luck and Night Slash: a critical hit.',
    sides: {
      p1: [mon('Honchkrow', ['Night Slash'], { ability: 'Super Luck' })],
      p2: [dummy('Snorlax')],
    },
    actions: [m(0)],
    expect: [P('|move|p1a: Honchkrow|Night Slash|p2a: Snorlax'), P('|-crit|p2a: Snorlax')],
  }),
  gen4({
    id: 'gen4-marvel-scale',
    covers: ['gen4/ability:marvelscale'],
    note: 'Marvel Scale: 1.5x Defense with a status.',
    sides: {
      p1: [dummy('Milotic', { ability: 'Marvel Scale' })],
      p2: [mon('Snorlax', ['Body Slam'])],
    },
    actions: times(3, m(0)),
    expect: [P('|-status|p1a: Milotic|par')],
    absent: [NO_CRIT],
    check: (main) => {
      const damageTaken = hpEvents(main.log).filter(
        (e) => e.who === 'p1a: Milotic' && e.kind === 'damage' && !e.from,
      );
      const clean = damageTaken.filter((e) => !e.status).map((e) => e.amount);
      const statused = damageTaken.filter((e) => e.status === 'par').map((e) => e.amount);
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      return fail(
        clean.length > 0 && statused.length > 0 && mean(statused) / mean(clean) <= 0.8,
        `Marvel Scale should cut damage (clean ${clean}, statused ${statused})`,
      );
    },
  }),
  gen4({
    id: 'gen4-blaze',
    covers: ['gen4/ability:blaze'],
    note: 'Blaze: 1.5x Fire moves at 1/3 HP or less.',
    sides: {
      p1: [mon('Infernape', ['Flamethrower'], { ability: 'Blaze' })],
      p2: [mon('Snorlax', ['Seismic Toss'])],
    },
    actions: times(3, m(0)),
    expect: [P('|-damage|p1a: Infernape|93/293')],
    absent: [NO_CRIT],
    check: (main) => {
      const d = hits(main, 'p2a: Snorlax');
      return fail(ratio(d[2], d[0]) >= 1.25, `Blaze boost missing (${d})`);
    },
  }),
  gen4({
    id: 'gen4-torrent',
    covers: ['gen4/ability:torrent'],
    note: 'Torrent: 1.5x Water moves at 1/3 HP or less.',
    sides: {
      p1: [mon('Swampert', ['Surf'], { ability: 'Torrent' })],
      p2: [mon('Snorlax', ['Seismic Toss'])],
    },
    actions: times(4, m(0)),
    expect: [P('|-damage|p1a: Swampert|41/341')],
    absent: [NO_CRIT],
    check: (main) => {
      const d = hits(main, 'p2a: Snorlax');
      return fail(ratio(d[3], d[0]) >= 1.25, `Torrent boost missing (${d})`);
    },
  }),
  gen4({
    id: 'gen4-inner-focus',
    covers: ['gen4/ability:innerfocus'],
    note: 'Inner Focus: Fake Out cannot make Lucario flinch.',
    sides: {
      p1: [mon('Lucario', ['Close Combat'], { ability: 'Inner Focus' })],
      p2: [mon('Ambipom', ['Fake Out'])],
    },
    actions: [m(0)],
    expect: [P('|move|p2a: Ambipom|Fake Out|p1a: Lucario'), P('|move|p1a: Lucario|Close Combat')],
    absent: [P('|cant|p1a: Lucario|flinch')],
  }),
  gen4({
    id: 'gen4-oblivious',
    covers: ['gen4/ability:oblivious'],
    note: 'Oblivious: Attract fails on Mamoswine (it works without the ability).',
    sides: {
      p1: [dummy('Mamoswine', { ability: 'Oblivious', gender: 'M' })],
      p2: [mon('Milotic', ['Attract'], { gender: 'F' })],
    },
    variant: {
      p1: [dummy('Mamoswine', { ability: 'Snow Cloak', gender: 'M' })],
      p2: [mon('Milotic', ['Attract'], { gender: 'F' })],
    },
    actions: [m(0)],
    expect: [P('|move|p2a: Milotic|Attract')],
    absent: [P('|-start|p1a: Mamoswine|Attract')],
    check: (_main, variant) =>
      fail(
        Boolean(variant?.log.some((l) => l.startsWith('|-start|p1a: Mamoswine|Attract'))),
        'Attract should work without Oblivious',
      ),
  }),

  // -------------------------------------------------------------------------
  // Items
  gen4({
    id: 'gen4-life-orb',
    covers: ['gen4/item:lifeorb', 'gen4/move:closecombat'],
    note: "Life Orb costs 1/10 HP per hit; Close Combat lowers the user's defences.",
    sides: {
      p1: [mon('Lucario', ['Close Combat'], { item: 'Life Orb', ability: 'Inner Focus' })],
      p2: [dummy('Snorlax')],
    },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Lucario|Close Combat|p2a: Snorlax'),
      P('|-unboost|p1a: Lucario|def|1'),
      P('|-unboost|p1a: Lucario|spd|1'),
      P('|-damage|p1a: Lucario|253/281|[from] item: Life Orb'),
    ],
  }),
  gen4({
    id: 'gen4-leftovers',
    covers: ['gen4/item:leftovers', 'gen4/move:seismictoss'],
    note: 'Leftovers heals 1/16 each turn; Seismic Toss deals damage equal to level.',
    sides: {
      p1: [dummy('Swampert', { item: 'Leftovers' })],
      p2: [mon('Blissey', ['Seismic Toss'])],
    },
    actions: [m(0)],
    expect: [
      P('|-damage|p1a: Swampert|241/341'),
      P('|-heal|p1a: Swampert|262/341|[from] item: Leftovers'),
    ],
  }),
  gen4({
    id: 'gen4-choice-band',
    covers: ['gen4/item:choiceband', 'gen4/move:xscissor'],
    note: 'Choice Band: 1.5x Attack and locked into the first move.',
    sides: {
      p1: [mon('Scizor', ['X-Scissor', 'Superpower'], { item: 'Choice Band' })],
      p2: [dummy('Snorlax')],
    },
    variant: { p1: [mon('Scizor', ['X-Scissor', 'Superpower'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Scizor|X-Scissor|p2a: Snorlax'), damage('p2a: Snorlax')],
    absent: [NO_CRIT],
    check: (main, variant) => {
      const r = ratio(hits(main, 'p2a: Snorlax')[0], hits(variant!, 'p2a: Snorlax')[0]);
      const locked = main.snapshots[0]!.moves;
      return (
        fail(r >= 1.4 && r <= 1.6, `Choice Band ratio ${r}`) ??
        fail(!locked[0]!.disabled && locked[1]!.disabled, 'Choice Band should lock the first move')
      );
    },
  }),
  gen4({
    id: 'gen4-choice-specs',
    covers: ['gen4/item:choicespecs', 'gen4/move:thunderbolt'],
    note: 'Choice Specs: 1.5x Sp. Atk and locked into the first move.',
    sides: {
      p1: [mon('Porygon-Z', ['Thunderbolt', 'Ice Beam'], { item: 'Choice Specs' })],
      p2: [dummy('Snorlax')],
    },
    variant: { p1: [mon('Porygon-Z', ['Thunderbolt', 'Ice Beam'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Porygon-Z|Thunderbolt|p2a: Snorlax'), damage('p2a: Snorlax')],
    absent: [NO_CRIT],
    check: (main, variant) => {
      const r = ratio(hits(main, 'p2a: Snorlax')[0], hits(variant!, 'p2a: Snorlax')[0]);
      const locked = main.snapshots[0]!.moves;
      return (
        fail(r >= 1.4 && r <= 1.6, `Choice Specs ratio ${r}`) ??
        fail(!locked[0]!.disabled && locked[1]!.disabled, 'Choice Specs should lock the first move')
      );
    },
  }),

  // -------------------------------------------------------------------------
  // Moves: priority
  gen4({
    id: 'gen4-extremespeed',
    covers: ['gen4/move:extremespeed'],
    note: 'Extreme Speed goes before a faster foe.',
    sides: { p1: [mon('Lucario', ['Extreme Speed'])], p2: [dummy('Jolteon')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Lucario|Extreme Speed|p2a: Jolteon'), damage('p2a: Jolteon')],
    check: (main) =>
      fail(moveOrder(main, 1)[0] === 'p1a: Lucario', 'Extreme Speed should move first'),
  }),
  gen4({
    id: 'gen4-machpunch',
    covers: ['gen4/move:machpunch'],
    note: 'Mach Punch goes before a faster foe and is four times as strong on Dark/Ice.',
    sides: { p1: [mon('Infernape', ['Mach Punch'])], p2: [dummy('Weavile')] },
    actions: [m(0)],
    expect: [P('|move|p1a: Infernape|Mach Punch|p2a: Weavile'), superEffective('p2a: Weavile')],
    check: (main) =>
      fail(moveOrder(main, 1)[0] === 'p1a: Infernape', 'Mach Punch should move first'),
  }),
  gen4({
    id: 'gen4-suckerpunch',
    covers: ['gen4/move:suckerpunch'],
    note: 'Sucker Punch fails against a status move and strikes first against an attack.',
    sides: { p1: [mon('Honchkrow', ['Sucker Punch'])], p2: [dummy('Blissey')] },
    variant: { p1: [mon('Honchkrow', ['Sucker Punch'])], p2: [mon('Jolteon', ['Thunderbolt'])] },
    actions: [m(0)],
    expect: [P('|move|p1a: Honchkrow|Sucker Punch|p2a: Blissey'), P('|-fail|p1a: Honchkrow')],
    check: (_main, variant) =>
      fail(
        Boolean(variant) && moveOrder(variant!, 1)[0] === 'p1a: Honchkrow',
        'Sucker Punch should strike a faster attacker first',
      ),
  }),

  // Moves: recoil and self-drops
  hit(
    'flareblitz',
    'Flare Blitz',
    mon('Infernape', ['Flare Blitz']),
    dummy('Snorlax'),
    'Flare Blitz: 1/3 of the damage as recoil.',
    [damage('p2a: Snorlax'), /^\|-damage\|p1a: Infernape\|.*\[from\] Recoil/],
  ),
  hit(
    'bravebird',
    'Brave Bird',
    mon('Honchkrow', ['Brave Bird']),
    dummy('Snorlax'),
    'Brave Bird: 1/3 of the damage as recoil.',
    [damage('p2a: Snorlax'), /^\|-damage\|p1a: Honchkrow\|.*\[from\] Recoil/],
  ),
  hit(
    'superpower',
    'Superpower',
    mon('Mamoswine', ['Superpower']),
    dummy('Snorlax'),
    "Superpower lowers the user's Attack and Defense.",
    [
      superEffective('p2a: Snorlax'),
      P('|-unboost|p1a: Mamoswine|atk|1'),
      P('|-unboost|p1a: Mamoswine|def|1'),
    ],
  ),
  hit(
    'leafstorm',
    'Leaf Storm',
    mon('Roserade', ['Leaf Storm']),
    dummy('Snorlax'),
    "Leaf Storm lowers the user's Sp. Atk by 2 stages.",
    [damage('p2a: Snorlax'), P('|-unboost|p1a: Roserade|spa|2')],
  ),
  gen4({
    id: 'gen4-explosion',
    covers: ['gen4/move:explosion'],
    note: 'Explosion hits hard and the user faints.',
    sides: { p1: [mon('Metagross', ['Explosion']), dummy('Blissey')], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Metagross|Explosion|p2a: Snorlax'),
      damage('p2a: Snorlax'),
      P('|faint|p1a: Metagross'),
    ],
  }),

  // Moves: added effects
  hit(
    'meteormash',
    'Meteor Mash',
    mon('Metagross', ['Meteor Mash']),
    dummy('Snorlax'),
    'Meteor Mash may raise Attack.',
    [damage('p2a: Snorlax'), P('|-boost|p1a: Metagross|atk|1')],
  ),
  hit(
    'flashcannon',
    'Flash Cannon',
    mon('Lucario', ['Flash Cannon']),
    dummy('Snorlax'),
    'Flash Cannon may lower Sp. Def.',
    [damage('p2a: Snorlax'), P('|-unboost|p2a: Snorlax|spd|1')],
  ),
  hit(
    'sludgebomb',
    'Sludge Bomb',
    mon('Roserade', ['Sludge Bomb']),
    dummy('Swampert'),
    'Sludge Bomb may poison.',
    [damage('p2a: Swampert'), status('p2a: Swampert', 'psn')],
  ),
  hit(
    'thunderpunch',
    'Thunder Punch',
    mon('Electivire', ['Thunder Punch']),
    dummy('Gyarados'),
    'Thunder Punch is four times as strong on Water/Flying.',
    [superEffective('p2a: Gyarados'), damage('p2a: Gyarados')],
  ),
  hit(
    'focusblast',
    'Focus Blast',
    mon('Gengar', ['Focus Blast']),
    dummy('Snorlax'),
    'Focus Blast is super effective on Normal.',
    [superEffective('p2a: Snorlax'), damage('p2a: Snorlax')],
  ),
  hit(
    'aurasphere',
    'Aura Sphere',
    mon('Togekiss', ['Aura Sphere']),
    dummy('Snorlax'),
    'Aura Sphere is super effective on Normal.',
    [superEffective('p2a: Snorlax'), damage('p2a: Snorlax')],
  ),
  hit(
    'surf',
    'Surf',
    mon('Starmie', ['Surf']),
    dummy('Tyranitar'),
    'Surf is super effective on Rock/Dark.',
    [superEffective('p2a: Tyranitar'), damage('p2a: Tyranitar')],
  ),
  hit(
    'icebeam',
    'Ice Beam',
    mon('Starmie', ['Ice Beam']),
    dummy('Garchomp'),
    'Ice Beam is four times as strong on Dragon/Ground.',
    [superEffective('p2a: Garchomp')],
  ),
  hit(
    'stoneedge',
    'Stone Edge',
    mon('Tyranitar', ['Stone Edge']),
    dummy('Togekiss'),
    'Stone Edge is super effective on Flying.',
    [superEffective('p2a: Togekiss'), damage('p2a: Togekiss')],
  ),
  hit(
    'dragonpulse',
    'Dragon Pulse',
    mon('Lucario', ['Dragon Pulse']),
    dummy('Garchomp'),
    'Dragon Pulse is super effective on Dragon.',
    [superEffective('p2a: Garchomp'), damage('p2a: Garchomp')],
  ),
  hit(
    'dragonclaw',
    'Dragon Claw',
    mon('Garchomp', ['Dragon Claw']),
    dummy('Dragonite'),
    'Dragon Claw is super effective on Dragon.',
    [superEffective('p2a: Dragonite'), damage('p2a: Dragonite')],
  ),
  gen4({
    id: 'gen4-brickbreak',
    covers: ['gen4/move:brickbreak'],
    note: 'Brick Break shatters Reflect.',
    sides: { p1: [mon('Electivire', ['Brick Break'])], p2: [mon('Blissey', ['Reflect'])] },
    actions: times(2, m(0)),
    expect: [
      P('|-sidestart|p2: Opponent|Reflect'),
      P('|move|p1a: Electivire|Brick Break|p2a: Blissey'),
      P('|-sideend|p2: Opponent|Reflect'),
    ],
  }),

  // Moves: status
  hit(
    'willowisp',
    'Will-O-Wisp',
    mon('Spiritomb', ['Will-O-Wisp']),
    dummy('Snorlax'),
    'Will-O-Wisp burns.',
    [status('p2a: Snorlax', 'brn')],
  ),
  hit('toxic', 'Toxic', mon('Milotic', ['Toxic']), dummy('Swampert'), 'Toxic badly poisons.', [
    status('p2a: Swampert', 'tox'),
    /^\|-damage\|p2a: Swampert\|.*\[from\] psn/,
  ]),
  hit(
    'hypnosis',
    'Hypnosis',
    mon('Gengar', ['Hypnosis']),
    dummy('Snorlax'),
    'Hypnosis puts the target to sleep.',
    [status('p2a: Snorlax', 'slp')],
  ),
  hit(
    'spore',
    'Spore',
    mon('Breloom', ['Spore']),
    dummy('Snorlax'),
    'Spore puts the target to sleep.',
    [status('p2a: Snorlax', 'slp')],
  ),
  hit(
    'sleeppowder',
    'Sleep Powder',
    mon('Roserade', ['Sleep Powder']),
    dummy('Snorlax'),
    'Sleep Powder puts the target to sleep.',
    [status('p2a: Snorlax', 'slp')],
  ),
  gen4({
    id: 'gen4-stealthrock',
    covers: ['gen4/move:stealthrock'],
    note: 'Stealth Rock hurts each foe that switches in, a quarter of max HP for Gyarados.',
    sides: {
      p1: [mon('Swampert', ['Stealth Rock', 'Surf'])],
      p2: [dummy('Pichu'), dummy('Gyarados')],
    },
    actions: [m(0), m(1), m(1), m(1)],
    expect: [
      P('|-sidestart|p2: Opponent|move: Stealth Rock'),
      P('|faint|p2a: Pichu'),
      P('|switch|p2a: Gyarados'),
      /^\|-damage\|p2a: Gyarados\|.*\[from\] Stealth Rock/,
    ],
  }),
  gen4({
    id: 'gen4-swordsdance',
    covers: ['gen4/move:swordsdance'],
    note: 'Swords Dance raises Attack by 2 stages.',
    sides: { p1: [mon('Lucario', ['Swords Dance'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|-boost|p1a: Lucario|atk|2')],
  }),
  gen4({
    id: 'gen4-dragondance',
    covers: ['gen4/move:dragondance'],
    note: 'Dragon Dance raises Attack and Speed by 1 stage.',
    sides: { p1: [mon('Tyranitar', ['Dragon Dance'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|-boost|p1a: Tyranitar|atk|1'), P('|-boost|p1a: Tyranitar|spe|1')],
  }),
  gen4({
    id: 'gen4-calmmind',
    covers: ['gen4/move:calmmind'],
    note: 'Calm Mind raises Sp. Atk and Sp. Def by 1 stage.',
    sides: { p1: [mon('Spiritomb', ['Calm Mind'])], p2: [dummy('Snorlax')] },
    actions: [m(0)],
    expect: [P('|-boost|p1a: Spiritomb|spa|1'), P('|-boost|p1a: Spiritomb|spd|1')],
  }),

  // Moves: recovery
  gen4({
    id: 'gen4-recover',
    covers: ['gen4/move:recover'],
    note: 'Recover heals half of max HP after a hit.',
    sides: { p1: [mon('Starmie', ['Recover'])], p2: [mon('Blissey', ['Seismic Toss'])] },
    actions: times(2, m(0)),
    expect: [
      P('|-damage|p1a: Starmie|'),
      P('|move|p1a: Starmie|Recover'),
      P('|-heal|p1a: Starmie|'),
    ],
  }),
  gen4({
    id: 'gen4-softboiled',
    covers: ['gen4/move:softboiled'],
    note: 'Soft-Boiled heals half of max HP after a hit.',
    sides: { p1: [mon('Blissey', ['Soft-Boiled'])], p2: [mon('Snorlax', ['Seismic Toss'])] },
    actions: times(2, m(0)),
    expect: [
      P('|-damage|p1a: Blissey|'),
      P('|move|p1a: Blissey|Soft-Boiled'),
      P('|-heal|p1a: Blissey|'),
    ],
  }),
  gen4({
    id: 'gen4-roost',
    covers: ['gen4/move:roost'],
    note: 'Roost heals half of max HP and grounds the user for the turn.',
    sides: { p1: [mon('Togekiss', ['Roost'])], p2: [mon('Lucario', ['Close Combat'])] },
    actions: [m(0)],
    expect: [
      P('|move|p1a: Togekiss|Roost|p1a: Togekiss'),
      P('|-heal|p1a: Togekiss|'),
      P('|-singleturn|p1a: Togekiss|move: Roost'),
    ],
  }),
];

/**
 * Kept out of `GEN4_MECHANICS` so the Gen 9 cloner does not replace the
 * existing Gen 9 Overgrow fixture. Gen 4 Grass starters need this key.
 */
export const GEN4_OVERGROW: MechanicsDefinition = gen4({
  id: 'gen4-overgrow',
  covers: ['gen4/ability:overgrow'],
  note: 'Overgrow: 1.5x Grass moves at 1/3 HP or less.',
  sides: {
    p1: [mon('Sceptile', ['Leaf Blade'], { ability: 'Overgrow' })],
    p2: [mon('Snorlax', ['Seismic Toss'])],
  },
  actions: times(3, m(0)),
  expect: [P('|-damage|p1a: Sceptile|81/281')],
  absent: [NO_CRIT],
  check: (main) => {
    const d = hits(main, 'p2a: Snorlax');
    return fail(ratio(d[2], d[0]) >= 1.25, `Overgrow boost missing (${d})`);
  },
});
