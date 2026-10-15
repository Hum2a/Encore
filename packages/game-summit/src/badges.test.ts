import { describe, expect, it } from 'vitest';
import {
  BADGE_IDS,
  battleBadges,
  beatEveryTrainer,
  isBadgeId,
  streakBadges,
  summitTrainerIds,
} from './badges.js';

const win = {
  outcome: 'won' as const,
  forfeited: false,
  left: 3,
  hpPermille: 400,
  turns: 20,
  switches: 2,
};

describe('badges', () => {
  it('awards nothing for losses, draws or give-ups', () => {
    expect(battleBadges({ ...win, outcome: 'lost' })).toEqual([]);
    expect(battleBadges({ ...win, outcome: 'draw' })).toEqual([]);
    expect(battleBadges({ ...win, outcome: 'lost', forfeited: true })).toEqual([]);
  });

  it('awards first win plus each special win', () => {
    expect(battleBadges(win)).toEqual(['first-win']);
    expect(battleBadges({ ...win, left: 6 })).toContain('flawless');
    expect(battleBadges({ ...win, turns: 8 })).toContain('speedrun');
    expect(battleBadges({ ...win, turns: 9 })).not.toContain('speedrun');
    expect(battleBadges({ ...win, switches: 0 })).toContain('no-switch');
    expect(battleBadges({ ...win, switches: undefined })).not.toContain('no-switch');
    expect(battleBadges({ ...win, left: 1, hpPermille: 16 })).toContain('comeback');
    expect(battleBadges({ ...win, left: 1, hpPermille: 17 })).not.toContain('comeback');
  });

  it('marks streak milestones', () => {
    expect(streakBadges(2)).toEqual([]);
    expect(streakBadges(7)).toEqual(['streak-3', 'streak-7']);
    expect(streakBadges(31)).toEqual(['streak-3', 'streak-7', 'streak-30']);
  });

  it('needs a win against every trainer for Beat them all', () => {
    const trainers = summitTrainerIds();
    expect(trainers).toEqual(
      expect.arrayContaining([
        'red',
        'lance',
        'steven',
        'wallace',
        'blue',
        'joey',
        'giovanni',
        'cynthia',
        'karen',
        'iris',
        'diantha',
        'kukui',
        'leon',
        'nemona',
      ]),
    );
    expect(beatEveryTrainer(['summit', 'summit-lance'])).toBe(false);
    expect(
      beatEveryTrainer([
        'summit',
        'summit-lance',
        'summit-steven',
        'summit-wallace',
        'summit-blue',
        'summit-little-cup',
        'summit-kanto',
        'summit-sinnoh',
        'summit-karen',
        'summit-iris',
        'summit-diantha',
        'summit-kukui',
        'summit-leon',
        'summit-nemona',
      ]),
    ).toBe(true);
  });

  it('knows its ids', () => {
    expect(BADGE_IDS).toHaveLength(9);
    expect(isBadgeId('flawless')).toBe(true);
    expect(isBadgeId('nope')).toBe(false);
  });
});
