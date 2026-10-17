import { describe, expect, it } from 'vitest';
import {
  adjacentMiss,
  archiveMark,
  closestCatalogNames,
  consecutiveWeekStreak,
  formatCountdown,
  formatEncoreTitle,
  foldPersonalBest,
  footerTip,
  localTimeNote,
  monthClearsAndBest,
  msUntilUtcMidnight,
  pickContinue,
  prefersReducedData,
  relativeDayLabel,
  releaseBucket,
  sortCatalogue,
  spoilerFreeShare,
  streakMissLine,
  timeOfDayGreeting,
  undoDepth,
} from './shell-day.js';

describe('shell-day', () => {
  it('formats page titles', () => {
    expect(formatEncoreTitle('Stitch', 'Daily')).toBe('Encore - Stitch - Daily');
    expect(formatEncoreTitle('Glyph', 'Practice')).toBe('Encore - Glyph - Practice');
  });

  it('suggests the three closest catalog names', () => {
    const names = ['Stitch', 'Quilt', 'Weave', 'Glyph', 'Summit'];
    expect(closestCatalogNames('stich', names)).toEqual(['Stitch', 'Glyph', 'Quilt']);
    expect(closestCatalogNames('quil', names)[0]).toBe('Quilt');
  });

  it('counts down to the next UTC midnight', () => {
    const now = Date.parse('2026-10-16T23:00:00.000Z');
    expect(msUntilUtcMidnight(now)).toBe(60 * 60 * 1000);
    expect(formatCountdown(msUntilUtcMidnight(now))).toBe('1:00:00');
    expect(formatCountdown(0)).toBe('0:00:00');
  });

  it('labels relative days and archive marks', () => {
    expect(relativeDayLabel('2026-10-15', '2026-10-16')).toBe('yesterday');
    expect(archiveMark('2026-10-15', '2026-10-16', { completed: true, elapsedMs: 10 })).toBe(
      'clear',
    );
    expect(archiveMark('2026-10-14', '2026-10-16', { completed: false, elapsedMs: 10 })).toBe(
      'loss',
    );
    expect(archiveMark('2026-10-13', '2026-10-16', undefined)).toBe('miss');
    expect(adjacentMiss(['2026-10-01', '2026-10-13', '2026-10-20'], '2026-10-16')).toEqual({
      prev: '2026-10-13',
      next: '2026-10-20',
    });
  });

  it('summarises a month without inventing a freeze', () => {
    const summary = monthClearsAndBest(
      [
        { date: '2026-10-01', completed: true, elapsedMs: 90_000 },
        { date: '2026-10-02', completed: true, elapsedMs: 40_000 },
        { date: '2026-09-30', completed: true, elapsedMs: 10_000 },
      ],
      '2026-10',
    );
    expect(summary).toEqual({ clears: 2, bestMs: 40_000 });
    expect(streakMissLine(false)).toMatch(/breaks the streak/);
    expect(streakMissLine(true)).toBeNull();
  });

  it('keeps share notes off the UTC day id', () => {
    const full = 'Encore Stitch\n2026-10-16\n1-2-3 path';
    expect(spoilerFreeShare(full)).toBe('Encore Stitch\n2026-10-16');
    expect(localTimeNote('6:40 PM')).not.toMatch(/2026-10-16/);
    expect(localTimeNote('6:40 PM')).toMatch(/UTC/);
  });

  it('picks reduced data, greetings, tips, and buckets', () => {
    expect(prefersReducedData(null, true)).toBe(true);
    expect(prefersReducedData('0', true)).toBe(false);
    expect(timeOfDayGreeting(9)).toBe('Good morning');
    expect(footerTip(0)).toMatch(/archive/);
    expect(releaseBucket('Summit trainer update')).toBe('summit');
    expect(releaseBucket('Glyph Duo boards')).toBe('glyph');
    expect(releaseBucket('Stitch walls')).toBe('grids');
  });

  it('tracks undo depth, bests, continue, weeks, and catalogue sort', () => {
    expect(undoDepth('stitch', { path: [0, 1, 2] })).toBe(2);
    expect(undoDepth('quilt', { history: [{}, {}] })).toBe(2);
    expect(
      foldPersonalBest(
        { bestTimeMs: 100, fewestGuesses: 4, fewestHints: 1 },
        { timeMs: 80, guesses: 6, hints: 0 },
      ),
    ).toEqual({
      bestTimeMs: 80,
      fewestGuesses: 4,
      fewestHints: 0,
    });
    expect(
      pickContinue([
        {
          gameId: 'stitch',
          name: 'Stitch',
          href: '/stitch',
          label: 'Today',
          finished: true,
          at: 2,
        },
        { gameId: 'quilt', name: 'Quilt', href: '/quilt', label: 'Today', finished: false, at: 1 },
      ])?.gameId,
    ).toBe('quilt');
    expect(consecutiveWeekStreak(['2026-10-05', '2026-09-28'], '2026-10-05')).toBe(2);
    expect(consecutiveWeekStreak(['2026-09-21'], '2026-10-05')).toBe(0);
    const sorted = sortCatalogue(
      [
        { id: 2, difficulty: 'hard', token: 'b' },
        { id: 1, difficulty: 'easy', token: 'a' },
      ],
      'unsolved',
      (token) => token === 'a',
    );
    expect(sorted.map((row) => row.token)).toEqual(['b', 'a']);
  });
});
