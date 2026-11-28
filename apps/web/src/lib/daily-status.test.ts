import { describe, expect, it } from 'vitest';
import { dailyDifficulty, dailyStatus } from './daily-status.js';

const summitMod = { isSolved: (s: unknown) => (s as { outcome?: string }).outcome === 'won' };
const gridMod = { isSolved: (s: unknown) => Boolean((s as { solved?: boolean }).solved) };

describe('home daily status', () => {
  it('reads Summit and PokéGuess dailies at medium and other games at easy', () => {
    expect(dailyDifficulty('summit')).toBe('medium');
    expect(dailyDifficulty('summit-lance')).toBe('medium');
    expect(dailyDifficulty('stitch')).toBe('easy');
    expect(dailyDifficulty('pokeguess')).toBe('medium');
    // Summit reads the remembered difficulty tier (v2).
    expect(dailyDifficulty('summit', 'hard')).toBe('hard');
    expect(dailyDifficulty('stitch', 'hard')).toBe('easy');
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

  it('marks a Meld daily in progress after the first merge and cleared when one tile remains', () => {
    expect(dailyStatus('meld', { merges: 0, cells: [{}, {}, null] })).toBe('open');
    expect(dailyStatus('meld', { merges: 2, cells: [{}, {}, null] })).toBe('in-progress');
    expect(dailyStatus('meld', { merges: 7, cells: [{}] })).toBe('cleared');
  });

  it('tracks PokéGuess guesses as in-progress until the daily is found', () => {
    expect(dailyStatus('pokeguess', { guesses: [], won: false })).toBe('open');
    expect(dailyStatus('pokeguess', { guesses: ['caterpie'], won: false })).toBe('in-progress');
    expect(dailyStatus('pokeguess', { guesses: ['tinkaton'], won: true })).toBe('cleared');
  });

  it('reads Summit status without downloading its game module or content', () => {
    expect(dailyStatus('summit-kanto', { phase: 'over', outcome: 'won' })).toBe('cleared');
    expect(dailyStatus('summit-sinnoh', { phase: 'over', outcome: 'draw' })).toBe('played');
    expect(dailyStatus('summit-gauntlet', { phase: 'battle' })).toBe('in-progress');
  });
});
