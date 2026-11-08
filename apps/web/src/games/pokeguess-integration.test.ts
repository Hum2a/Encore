import { expect, it } from 'vitest';
import {
  applyMove,
  init,
  pokeguessGameModule,
  pokeguessShareText,
  shareContainsSpeciesName,
} from '@encore/game-pokeguess';
import { loadHostAdapter } from '../routes/host-adapters/index.js';
import {
  isGridLogicGame,
  isKnownGame,
  listPlayerGamesByFamily,
  loadGameModule,
} from './registry.js';
import { computePlayProgressScore } from '../lib/progress-score.js';
import { dailyDifficulty } from '../lib/daily-status.js';

it('registers PokéGuess as a public non-grid Pokémon guess game', async () => {
  expect(isKnownGame('pokeguess')).toBe(true);
  expect(isGridLogicGame('pokeguess')).toBe(false);
  expect(await loadGameModule('pokeguess')).toBe(pokeguessGameModule);
  expect(listPlayerGamesByFamily('pokemon-battle').some((entry) => entry.id === 'pokeguess')).toBe(
    true,
  );
  expect(dailyDifficulty('pokeguess')).toBe('medium');
});

it('adapts counters, restore integrity, spoiler-free share and progress', async () => {
  const adapter = await loadHostAdapter('pokeguess');
  const puzzle = {
    targetSpeciesId: 'pikachu',
    seed: 'host',
    generatorVersion: 1,
  } as const;
  const initial = init(puzzle);
  const wrong = applyMove(initial, { type: 'guess', speciesId: 'bulbasaur' }).state;
  const won = applyMove(wrong, { type: 'guess', speciesId: 'pikachu' }).state;
  expect(adapter.defaultDifficulty('easy')).toBe('medium');
  expect(adapter.counters!(won)).toEqual({ moves: 2, hints: 0 });
  expect(
    adapter.validateSaved({ puzzle, playState: won, difficulty: 'medium', elapsedMs: 10 }),
  ).toBe(true);
  expect(
    adapter.storageKey!({
      gameId: 'pokeguess',
      mode: 'archive',
      date: '2026-01-15',
      difficulty: 'medium',
      practiceToken: null,
      searchParams: new URLSearchParams(),
    }),
  ).toBe('pokeguess:archive:2026-01-15:medium');
  const share = adapter.shareText!({
    gameId: 'pokeguess',
    mode: 'daily',
    date: '2026-11-08',
    difficulty: 'medium',
    practiceToken: null,
    searchParams: new URLSearchParams(),
    playState: won,
    solved: true,
    elapsedMs: 12_000,
    hintsUsed: 0,
    currentStreak: 1,
  });
  expect(share).toBe(pokeguessShareText(won, '2026-11-08'));
  expect(shareContainsSpeciesName(share!, won)).toBe(false);
  expect(share).not.toMatch(/pikachu/i);
  expect(computePlayProgressScore('pokeguess', won)).toBeGreaterThan(
    computePlayProgressScore('pokeguess', initial),
  );
});
