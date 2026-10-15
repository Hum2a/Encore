import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import coverage from '../mechanics-coverage.json' with { type: 'json' };
import { createTranslator, translateProtocol, type MessageEvent } from './translate.js';

interface Golden {
  covers: string[];
  matched: string[];
  steps: string[][];
}
// Mechanics fixtures live with the engine; their goldens pin the protocol.
const goldens = JSON.parse(
  readFileSync(
    new URL('../../../battle-engine/src/__fixtures__/mechanics/goldens.json', import.meta.url),
    'utf8',
  ),
) as { fixtures: Record<string, Golden> };

const GENERIC = 'Something happened in the battle.';
const red = { trainerName: 'Red' };

/** Gen 1 and Gen 4 fixtures carry their generation in the id (`gen1-...`). */
const generationOf = (id: string) => Number(/^gen(\d)-/.exec(id)?.[1] ?? 3);

function translateFixture(golden: Golden, id = '') {
  const unknown: string[] = [];
  const translator = createTranslator({
    ...red,
    generation: generationOf(id),
    onUnknown: (kind) => unknown.push(kind),
  });
  const events = golden.steps.flatMap((step) => translator.translate(step));
  return { events, unknown };
}

/** The text for each matched mechanic line (first occurrence after the previous match). */
function mechanicTexts(events: MessageEvent[], matched: string[]): string[] {
  let from = 0;
  return matched.map((line) => {
    const index = events.findIndex((e, i) => i >= from && e.line === line);
    from = index + 1;
    return index === -1 ? '<missing>' : events[index]!.text;
  });
}

describe('translateProtocol', () => {
  it('names the player plainly with exact HP and the trainer with percentages', () => {
    const events = translateProtocol(
      [
        '|switch|p1a: Gengar|Gengar, M|261/261',
        '|switch|p2a: Snorlax|Snorlax, M|461/461',
        '|move|p2a: Snorlax|Body Slam|p1a: Gengar',
        '|-damage|p1a: Gengar|200/261',
        '|move|p1a: Gengar|Psychic|p2a: Snorlax',
        '|-damage|p2a: Snorlax|300/461',
        '|-heal|p2a: Snorlax|461/461',
      ],
      red,
    );
    expect(events.map((e) => [e.kind, e.text])).toEqual([
      ['switch', 'Go, Gengar!'],
      ['switch', 'Red sent out Snorlax!'],
      ['msg', "Red's Snorlax used Body Slam!"],
      ['quiet', 'Gengar lost 61 HP.'],
      ['msg', 'Gengar used Psychic!'],
      ['quiet', "Red's Snorlax lost 35% of its health."],
      ['msg', "Red's Snorlax regained 35% of its health."],
    ]);
    expect(events[3]!.snapshotDelta).toEqual({
      pokemon: { side: 'p', name: 'Gengar', hp: 200, maxhp: 261, status: '' },
    });
    expect(events[1]!.snapshotDelta?.pokemon?.switchIn).toEqual({ species: 'Snorlax' });
  });

  it('can be primed with HP after a restore', () => {
    const translator = createTranslator(red);
    translator.prime({
      p: [{ name: 'Mew', hp: 300, maxhp: 341 }],
      r: [{ name: 'Snorlax', hp: 461, maxhp: 461 }],
    });
    expect(
      translator
        .translate(['|-damage|p1a: Mew|250/341', '|-damage|p2a: Snorlax|230/461'])
        .map((e) => e.text),
    ).toEqual(['Mew lost 50 HP.', "Red's Snorlax lost 50% of its health."]);
  });

  it('remembers weather so the end message fits', () => {
    const translator = createTranslator(red);
    translator.translate(['|-weather|RainDance']);
    expect(translator.translate(['|-weather|none'])[0]!.text).toBe('The rain stopped.');
  });

  it('strips timestamps and resolves split blocks', () => {
    const events = translateProtocol(
      [
        '|t:|1700000000',
        '|switch|p1a: Mew|Mew, M|341/341',
        '|split|p1',
        '|-damage|p1a: Mew|100/341',
        '|-damage|p1a: Mew|29/100',
        '|turn|2',
      ],
      red,
    );
    // The private (exact) line of the split block is used; the public % line is dropped.
    expect(events.map((e) => e.text)).toEqual(['Go, Mew!', 'Mew lost 241 HP.', 'Turn 2']);
  });

  it('reports the end of a battle', () => {
    expect(translateProtocol(['|win|Player'], red)[0]).toMatchObject({
      kind: 'end',
      text: 'You beat Red!',
      snapshotDelta: { outcome: 'won' },
    });
    expect(translateProtocol(['|win|Red'], red)[0]!.text).toBe('Red won the battle.');
    expect(translateProtocol(['|tie'], red)[0]).toMatchObject({
      kind: 'end',
      snapshotDelta: { outcome: 'draw' },
    });
  });

  it('falls back to a generic line and reports unknown kinds', () => {
    const onUnknown = vi.fn();
    const [event] = translateProtocol(['|-zbroken|p1a: Mew'], { ...red, onUnknown });
    expect(event).toMatchObject({ kind: 'quiet', text: GENERIC });
    expect(onUnknown).toHaveBeenCalledWith('-zbroken', '|-zbroken|p1a: Mew');
    expect(
      translateProtocol(['|debug|anything', '|', '|upkeep'], { ...red, onUnknown }),
    ).toHaveLength(3);
    expect(onUnknown).toHaveBeenCalledTimes(1);
  });
});

describe('mechanics fixtures (section 15)', () => {
  const entries = Object.entries(goldens.fixtures);

  it.each(entries)('%s translates with no unknown kinds', (id, golden) => {
    const { events, unknown } = translateFixture(golden, id);
    expect(unknown).toEqual([]);
    for (const text of mechanicTexts(events, golden.matched)) {
      expect(text).not.toBe('<missing>');
      expect(text).not.toBe(GENERIC);
    }
    for (const event of events) expect(event.text).not.toMatch(/[‐-―]/);
  });

  it('describes every mechanic (reviewed snapshot)', () => {
    const texts = Object.fromEntries(
      entries.map(([id, golden]) => [
        id,
        mechanicTexts(translateFixture(golden, id).events, golden.matched),
      ]),
    );
    expect(texts).toMatchSnapshot();
  });

  it.each([
    ['intimidate', ['Gyarados intimidates the foe!', "Red's Machamp's Attack fell!"]],
    ['clear-body', ["Red's Metagross's Clear Body keeps its stats from falling!"]],
    ['trace', ["Gardevoir traced Red's Gyarados's Intimidate!"]],
    ['levitate', ["Red's Rhydon used Earthquake!", "It doesn't affect Gengar..."]],
    [
      'volt-absorb',
      ["Jolteon's Volt Absorb restored its HP.", "Jolteon's Volt Absorb made it immune!"],
    ],
    ['flash-fire', ["The power of Houndoom's Fire moves rose!"]],
    [
      'sand-stream',
      [
        "Tyranitar's Sand Stream whipped up a sandstorm!",
        "Red's Snorlax is buffeted by the sandstorm.",
      ],
    ],
    ['static', ["Red's Ampharos's Static paralysed Machamp!"]],
    ['synchronize', ["Espeon's Synchronize paralysed Red's Jolteon!"]],
    ['keen-eye', ["Skarmory's Keen Eye keeps its accuracy from falling!"]],
    ['sturdy', ["Donphan's Sturdy blocked the one-hit KO!"]],
    ['immunity', ["Snorlax's Immunity made it immune!"]],
    ['leftovers', ['Snorlax lost 100 HP.', 'Snorlax restored a little HP using its Leftovers.']],
    [
      'chesto-rest',
      ['Snorlax slept and became healthy!', 'Snorlax ate its Chesto Berry!', 'Snorlax woke up!'],
    ],
    ['sitrus-berry', ['Snorlax ate its Sitrus Berry!']],
    [
      'spikes-roar-rapid-spin',
      [
        "Spikes were scattered around Red's team.",
        "Red's Blastoise was dragged out!",
        "Red's Blastoise is hurt by the spikes.",
        "Red's Blastoise blew away the spikes!",
      ],
    ],
    ['pursuit', ['Gengar is caught as it tries to switch out!', "Red's Tyranitar used Pursuit!"]],
    [
      'focus-punch',
      ['Breloom is tightening its focus!', "Breloom lost its focus and couldn't move!"],
    ],
    ['fake-out', ["Red's Snorlax flinched and couldn't move!", 'But it failed!']],
    ['protect', ['Snorlax braced itself!', 'Snorlax protected itself!', 'But it failed!']],
    [
      'substitute',
      [
        'Snorlax put up a substitute!',
        'The substitute took the hit for Snorlax!',
        "Snorlax's substitute faded!",
      ],
    ],
    [
      'reflect-brick-break',
      ["Reflect now guards Red's team against physical moves.", 'The Reflect was shattered!'],
    ],
    [
      'light-screen',
      [
        'Light Screen now guards your team against special moves.',
        'Light Screen wore off for your team.',
      ],
    ],
    ['bulk-up-curse-haze', ['Every stat change was eliminated!']],
    [
      'curse-ghost',
      [
        "Gengar cut its own HP and laid a curse on Red's Blissey!",
        "Red's Blissey is afflicted by the curse.",
      ],
    ],
    [
      'confuse-ray',
      [
        "Red's Blissey became confused!",
        'It hurt itself in its confusion!',
        "Red's Blissey snapped out of its confusion!",
      ],
    ],
    [
      'paralysis',
      [
        'Jolteon is paralysed! It may be unable to move!',
        'Jolteon is already paralysed.',
        "Jolteon is paralysed! It can't move!",
      ],
    ],
    [
      'freeze',
      [
        "Red's Snorlax was frozen solid!",
        "Red's Snorlax is frozen solid!",
        "Red's Snorlax thawed out!",
      ],
    ],
    ['burn', ['Machamp was burned!', 'Machamp is hurt by its burn.']],
    ['struggle', ['Mew used Struggle!', 'Mew is damaged by the recoil.']],
    ['gen1-amnesia', ['Slowbro used Amnesia!', "Slowbro's Special rose sharply!"]],
    ['gen1-hyperbeam', ['Tauros used Hyper Beam!', 'Tauros must recharge!']],
    ['gen4-roost', ['Togekiss used Roost!', 'Togekiss landed to rest for the turn.']],
    [
      'explosion-draw',
      [
        'Steelix fainted!',
        "Red's Pikachu fainted!",
        'Both sides are out of Pokémon. The battle is a draw.',
      ],
    ],
  ] as const)('%s reads naturally', (id, expected) => {
    const texts = translateFixture(goldens.fixtures[id]!, id).events.map((e) => e.text);
    let from = 0;
    for (const text of expected) {
      const index = texts.indexOf(text, from);
      expect(index, `"${text}" in ${id}`).toBeGreaterThanOrEqual(0);
      from = index + 1;
    }
  });
});

describe('coverage gate (S5)', () => {
  it('is strict and every entry is backed by a fixture', () => {
    expect(coverage.pendingSeverity).toBe('error');
    const covered = new Set(Object.values(goldens.fixtures).flatMap((g) => g.covers));
    for (const [key, status] of Object.entries(coverage.entries)) {
      expect(status, key).toBe('covered');
      expect(covered.has(key), `${key} has no mechanics fixture`).toBe(true);
    }
  });
});
