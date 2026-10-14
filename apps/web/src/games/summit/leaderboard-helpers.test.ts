import { summitGameModule, toJournal } from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import {
  bucketLabel,
  entryBreakdown,
  pipsForLeft,
  replayStateFromJournal,
  summitTab,
  topPercent,
} from './leaderboard-helpers.js';

const entry = { rank: 1, userId: '00000000-0000-4000-8000-000000000001', displayName: 'Ash' };

describe('leaderboard helpers', () => {
  it('maps tabs and falls back to Today', () => {
    expect(summitTab('season')).toBe('season');
    expect(summitTab('nope')).toBe('today');
    expect(summitTab(null)).toBe('today');
  });

  it('draws six pips, standing first', () => {
    expect(pipsForLeft(2)).toEqual(['standing', 'standing', 'down', 'down', 'down', 'down']);
    expect(pipsForLeft(9)).toEqual(Array(6).fill('standing'));
  });

  it('rebuilds the score breakdown for a row (the 736 example)', () => {
    expect(
      entryBreakdown({
        ...entry,
        outcome: 'won',
        left: 3,
        hpPermille: 410,
        turns: 19,
        redKos: 6,
      }),
    ).toMatchObject({ win: 500, left: 150, hp: 62, pace: 24 });
    // A give-up that still had Pokémon standing.
    expect(
      entryBreakdown({ ...entry, outcome: 'lost', left: 4, hpPermille: 500, turns: 5, redKos: 2 }),
    ).toMatchObject({ kos: 80 });
    expect(entryBreakdown(entry)).toBeNull();
  });

  it('formats Top N% and score ranges', () => {
    expect(topPercent(87.6)).toBe('Top 12%');
    expect(topPercent(100)).toBe('Top 1%');
    expect(topPercent(0)).toBe('Top 100%');
    expect(bucketLabel(0)).toBe('0-49');
    expect(bucketLabel(14)).toBe('700-749');
    expect(bucketLabel(20)).toBe('1000');
  });

  it('turns a stored journal back into replayable play state', () => {
    const { puzzle } = summitGameModule.generate({ seed: 'lb-replay', difficulty: 'medium' });
    let state = summitGameModule.applyMove(summitGameModule.init(puzzle), {
      type: 'lead',
      idx: 2,
    }).state;
    state = summitGameModule.applyMove(state, { type: 'start' }).state;
    state = summitGameModule.applyMove(state, { type: 'forfeit' }).state;
    const rebuilt = replayStateFromJournal('summit', toJournal(state));
    expect(rebuilt?.playState.lead).toBe(2);
    expect(rebuilt?.playState.puzzle).toEqual(puzzle);
    expect(replayStateFromJournal('summit', { v: 9 })).toBeNull();
  });
});
