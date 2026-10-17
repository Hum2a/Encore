import { expect, it } from 'vitest';
import { initPlay, applyMove, stackGameModule, STACK_BAND_COUNTS } from '@encore/game-stack';
import { getHostAdapter } from '../routes/host-adapters/index.js';
import {
  isGridLogicGame,
  isKnownGame,
  listPlayerGamesByFamily,
  loadGameModule,
} from './registry.js';
import { catalogueVersionForGame } from '../lib/catalogue-progress.js';
import {
  curatedCataloguePuzzleId,
  hasGameCatalogue,
  isCuratedCatalogueToken,
} from '../lib/catalogue.js';
import { computePlayProgressScore } from '../lib/progress-score.js';

it('registers a public non-grid game with a complete catalogue', async () => {
  expect(isKnownGame('stack')).toBe(true);
  expect(isGridLogicGame('stack')).toBe(false);
  expect(await loadGameModule('stack')).toBe(stackGameModule);
  expect(listPlayerGamesByFamily('technology-guess')[0]?.status).toBe('live');
  expect(hasGameCatalogue('stack')).toBe(true);
  expect(catalogueVersionForGame('stack')).toBe('stack-v1');
  expect(isCuratedCatalogueToken('stack-cat-v1-easy-0000')).toBe(true);
  expect(curatedCataloguePuzzleId('stack-cat-v1-medium-0000')).toBe(STACK_BAND_COUNTS.easy + 1);
  expect(isCuratedCatalogueToken('stack-cat-v1-hard-9999')).toBe(false);
});
it('adapts counters, result, restore integrity and account merge progress', () => {
  const adapter = getHostAdapter('stack');
  const { puzzle } = stackGameModule.generate({ seed: 'test', difficulty: 'easy' });
  const initial = initPlay(puzzle);
  const state = applyMove(initial, { type: 'guess', technologyId: puzzle.targetId }).state;
  expect(adapter.defaultDifficulty('expert')).toBe('easy');
  expect(adapter.defaultDifficulty('hard')).toBe('hard');
  expect(adapter.counters!(state)).toEqual({ moves: 1, hints: 0 });
  expect(adapter.resultProps!(state, null).outcome).toBe('won');
  expect(
    adapter.validateSaved({ puzzle, playState: state, difficulty: 'easy', elapsedMs: 10 }),
  ).toBe(true);
  expect(computePlayProgressScore('stack', state)).toBeGreaterThan(
    computePlayProgressScore('stack', initial),
  );
});
