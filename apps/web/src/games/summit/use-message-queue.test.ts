import type { BattlerView, Snapshot } from '@encore/battle-engine';
import { createTranslator } from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import { applyDelta, hpBand, hpPercent, viewFromSnapshot } from './battle-view.js';
import { EMPTY_QUEUE, queueReducer } from './use-message-queue.js';

const mon = (name: string, slot: number, hp = 300): BattlerView => ({
  slot,
  species: name,
  name,
  hp,
  maxhp: 300,
  status: '',
  fainted: hp === 0,
  item: '',
  ability: '',
  boosts: {},
});

const before: Snapshot = {
  p: [mon('Gengar', 0), mon('Snorlax', 1)],
  r: [mon('Pikachu', 0), mon('Espeon', 1)],
  pa: 0,
  ra: 0,
  turn: 1,
  outcome: 'playing',
  needSwitch: false,
  canSwitch: true,
  switches: [1],
  moves: [],
};
const after: Snapshot = { ...before, turn: 2, r: [mon('Pikachu', 0, 0), mon('Espeon', 1)], ra: 1 };

const lines = [
  '|move|p1a: Gengar|Thunderbolt|p2a: Pikachu',
  '|-damage|p2a: Pikachu|0 fnt',
  '|faint|p2a: Pikachu',
  '|',
  '|upkeep',
  '|switch|p2a: Espeon|Espeon, M|300/300',
  '|turn|2',
];

function batch() {
  const translator = createTranslator({ trainerName: 'Red' });
  translator.prime({ p: before.p, r: before.r });
  const reset = queueReducer(EMPTY_QUEUE, { type: 'reset', snapshot: before });
  return queueReducer(reset, { type: 'push', events: translator.translate(lines), final: after });
}

describe('message queue', () => {
  it('shows one visible message at a time and applies quiet deltas with the next one', () => {
    let state = batch();
    expect(state.current?.text).toBe('Gengar used Thunderbolt!');
    expect(state.view?.r[0]?.hp).toBe(300);
    state = queueReducer(state, { type: 'advance' });
    // The damage line is quiet; it lands together with the faint message.
    expect(state.current?.text).toBe("Red's Pikachu fainted!");
    expect(state.view?.r[0]).toMatchObject({ hp: 0, fainted: true });
    state = queueReducer(state, { type: 'advance' });
    expect(state.current?.text).toBe('Red sent out Espeon!');
    expect(state.view?.ra).toBe(1);
    state = queueReducer(state, { type: 'advance' });
    // Turn markers are logged but never take over the text box.
    expect(state.current?.text).toBe('Red sent out Espeon!');
    expect(state.log.at(-1)?.text).toBe('Turn 2');
    expect(state.pending).toEqual([]);
    expect(state.final).toBeNull();
    expect(state.view?.turn).toBe(2);
  });

  it('skips to the end and adopts the engine snapshot', () => {
    const state = queueReducer(batch(), { type: 'skip' });
    expect(state.current?.text).toBe('Red sent out Espeon!');
    expect(state.view).toMatchObject({ ra: 1, turn: 2 });
    expect(state.log.map((e) => e.text)).toEqual([
      'Gengar used Thunderbolt!',
      "Red's Pikachu fainted!",
      'Red sent out Espeon!',
      'Turn 2',
    ]);
  });

  it('skipTurn advances through messages until the turn marker is logged', () => {
    const afterSkip = queueReducer(batch(), { type: 'skipTurn' });
    expect(afterSkip.log.some((e) => e.text === 'Turn 2')).toBe(true);
    expect(afterSkip.current?.text).toBe('Red sent out Espeon!');
  });

  it('announces the whole batch at once, assertively when something fainted', () => {
    const state = batch();
    expect(state.announcement).toBe(
      "Gengar used Thunderbolt! Red's Pikachu fainted! Red sent out Espeon!",
    );
    expect(state.assertive).toBe(true);
  });

  it('can push a batch instantly (restore)', () => {
    const translator = createTranslator({ trainerName: 'Red' });
    const state = queueReducer(EMPTY_QUEUE, {
      type: 'push',
      events: translator.translate(lines),
      final: after,
      instant: true,
    });
    expect(state.pending).toEqual([]);
    expect(state.view?.ra).toBe(1);
  });
});

describe('battle view', () => {
  it('tracks boosts, weather, screens and clears', () => {
    let view = viewFromSnapshot(before);
    view = applyDelta(view, { pokemon: { side: 'p', name: 'Gengar', boosts: { spa: 2 } } });
    view = applyDelta(view, { pokemon: { side: 'p', name: 'Gengar', boosts: { spa: 6 } } });
    expect(view.p[0]!.boosts.spa).toBe(6);
    view = applyDelta(view, { weather: 'RainDance' });
    view = applyDelta(view, { sideCondition: { side: 'r', condition: 'Reflect', active: true } });
    expect(view).toMatchObject({ weather: 'RainDance', conditions: { r: ['Reflect'] } });
    view = applyDelta(view, { clearAllBoosts: true });
    expect(view.p[0]!.boosts).toEqual({});
    expect(applyDelta(view, { pokemon: { side: 'p', name: 'Nobody', hp: 1 } })).toEqual(view);
    // A new snapshot keeps the field state the snapshot does not carry.
    expect(viewFromSnapshot(after, view)).toMatchObject({
      weather: 'RainDance',
      conditions: { r: ['Reflect'] },
    });
  });

  it('bands HP and shows percentages that never read 0 while standing', () => {
    expect([hpBand(300, 300), hpBand(120, 300), hpBand(60, 300)]).toEqual(['high', 'mid', 'low']);
    expect(hpPercent(1, 300)).toBe(1);
    expect(hpPercent(0, 300)).toBe(0);
  });
});
