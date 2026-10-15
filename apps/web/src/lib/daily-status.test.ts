import { describe, expect, it } from 'vitest';
import { dailyDifficulty, dailyStatus } from './daily-status.js';

const summitMod = { isSolved: (s: unknown) => (s as { outcome?: string }).outcome === 'won' };
const gridMod = { isSolved: (s: unknown) => Boolean((s as { solved?: boolean }).solved) };

describe('home daily status', () => {
  it('reads Summit dailies at medium and everything else at easy', () => {
    expect(dailyDifficulty('summit')).toBe('medium');
    expect(dailyDifficulty('summit-lance')).toBe('medium');
    expect(dailyDifficulty('stitch')).toBe('easy');
  });

  it('counts any finished Summit battle as done for the day', () => {
    expect(dailyStatus('summit', { phase: 'over', outcome: 'won' }, summitMod)).toBe('cleared');
    expect(dailyStatus('summit', { phase: 'over', outcome: 'lost' }, summitMod)).toBe('played');
    expect(dailyStatus('summit', { phase: 'over', outcome: 'void' }, summitMod)).toBe('played');
    expect(dailyStatus('summit', { phase: 'battle', outcome: null }, summitMod)).toBe(
      'in-progress',
    );
    expect(dailyStatus('summit', { phase: 'lead', outcome: null }, summitMod)).toBe('open');
  });

  it('keeps other games to solved or open', () => {
    expect(dailyStatus('stitch', { solved: true }, gridMod)).toBe('cleared');
    expect(dailyStatus('stitch', { solved: false }, gridMod)).toBe('open');
    expect(dailyStatus('stitch', null, gridMod)).toBe('open');
  });
});
