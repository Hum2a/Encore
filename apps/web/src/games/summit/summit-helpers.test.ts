import type { Snapshot } from '@encore/battle-engine';
import {
  summitGameModule,
  type CompiledSet,
  type MessageEvent,
  type SummitPlayState,
} from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import {
  formatCountdown,
  groupLog,
  nextUtcMidnight,
  seenSlots,
  speedOrder,
  summitBattleEndProps,
} from './summit-helpers.js';
import {
  challengeLink,
  challengeTarget,
  challengeVerdict,
  parseChallenge,
} from '../../lib/summit-challenge.js';

const set = (species: string, spe: number) => ({ species, stats: { spe } }) as CompiledSet;
const event = (kind: MessageEvent['kind'], text: string) =>
  ({ kind, text, snapshotDelta: null, line: '' }) as MessageEvent;

describe('nextUtcMidnight', () => {
  it('counts down to the next 00:00 UTC', () => {
    const { at, ms } = nextUtcMidnight(new Date('2026-11-01T22:30:00Z'));
    expect(at.toISOString()).toBe('2026-11-02T00:00:00.000Z');
    expect(ms).toBe(90 * 60_000);
  });

  it('rolls over months and years', () => {
    expect(nextUtcMidnight(new Date('2026-12-31T00:00:00Z')).at.toISOString()).toBe(
      '2027-01-01T00:00:00.000Z',
    );
  });
});

describe('formatCountdown', () => {
  it('shows hours and minutes, or minutes alone', () => {
    expect(formatCountdown(90 * 60_000)).toBe('1h 30m');
    expect(formatCountdown(59 * 60_000 + 59_000)).toBe('59m');
    expect(formatCountdown(-5)).toBe('0m');
  });
});

describe('speedOrder', () => {
  it('ranks fastest first and keeps your Pokémon ahead on ties', () => {
    const order = speedOrder([set('Jolteon', 200), set('Snorlax', 50)], [set('Pikachu', 200)]);
    expect(order.map((entry) => `${entry.side}:${entry.name}`)).toEqual([
      'you:Jolteon',
      'trainer:Pikachu',
      'you:Snorlax',
    ]);
  });
});

describe('seenSlots', () => {
  it('collects every trainer slot that has been active', () => {
    const state = {
      turns: [{ snapshot: { ra: 0 } }, { snapshot: { ra: 2 } }, { snapshot: { ra: -1 } }],
    } as unknown as SummitPlayState;
    expect([...seenSlots(state, { ra: 4 } as Snapshot)].sort()).toEqual([0, 2, 4]);
    expect([...seenSlots(state, null)].sort()).toEqual([0, 2]);
  });
});

describe('groupLog', () => {
  it('groups messages under their turn and drops empty turns', () => {
    const log = [
      event('switch', 'Go! Jolteon!'),
      event('turn', 'Turn 1'),
      event('msg', 'Jolteon used Thunderbolt!'),
      event('turn', 'Turn 2'),
      event('turn', 'Turn 3'),
      event('faint', 'Pikachu fainted!'),
    ];
    expect(groupLog(log)).toEqual([
      [0, ['Go! Jolteon!']],
      [1, ['Jolteon used Thunderbolt!']],
      [3, ['Pikachu fainted!']],
    ]);
  });
});

describe('summitBattleEndProps', () => {
  it('reports the result of a finished attempt only', () => {
    const puzzle = summitGameModule.generate({ seed: 'battle-end', difficulty: 'medium' }).puzzle;
    const started = summitGameModule.applyMove(summitGameModule.init(puzzle), {
      type: 'start',
    }).state;
    expect(summitBattleEndProps(started)).toBeNull();
    const gaveUp = summitGameModule.applyMove(started, { type: 'forfeit' }).state;
    expect(summitBattleEndProps(gaveUp)).toEqual({
      outcome: 'lost',
      turns: 0,
      left: 6,
      score: 0,
      forfeit: true,
      switches: 0,
    });
  });
});

describe('challenge a friend', () => {
  const origin = 'https://encore.casa';
  it('builds and parses links, capping the name', () => {
    const link = challengeLink(
      origin,
      'summit',
      '2026-11-02',
      736.4,
      '  A very long name indeed for a link ',
    );
    const url = new URL(link);
    expect(url.pathname).toBe('/summit/challenge');
    const parsed = parseChallenge(url.searchParams)!;
    expect(parsed).toEqual({
      beat: 736,
      day: '2026-11-02',
      from: 'A very long name indeed',
    });
    expect(parseChallenge(new URLSearchParams('beat=2000&day=2026-11-02'))).toBeNull();
    expect(parseChallenge(new URLSearchParams('beat=10&day=today'))).toBeNull();
  });

  it('sends same-day links to today and older ones to the archive', () => {
    const c = { beat: 500, day: '2026-11-02', from: null };
    expect(challengeTarget('summit', c, '2026-11-02')).toBe('/summit?beat=500&day=2026-11-02');
    expect(challengeTarget('summit', c, '2026-11-05')).toBe(
      '/summit/d/2026-11-02?beat=500&day=2026-11-02',
    );
  });

  it('words the verdict', () => {
    const c = { beat: 500, day: '2026-11-02', from: 'Ash' };
    expect(challengeVerdict(c, 600)).toBe("You beat Ash's 500!");
    expect(challengeVerdict(c, 500)).toBe("You tied Ash's 500.");
    expect(challengeVerdict({ ...c, from: null }, 100)).toBe(
      'Not this time: their 500 still stands.',
    );
  });
});
