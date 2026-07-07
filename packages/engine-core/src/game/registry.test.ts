import { describe, expect, it } from 'vitest';
import { clearGames, getGame, listGames, registerGame } from './registry.js';
import { stubGameModule } from '../testing/stub-game.js';

describe('game registry', () => {
  it('registers and retrieves games', () => {
    clearGames();
    registerGame(stubGameModule);
    expect(getGame('stub')).toBe(stubGameModule);
    expect(listGames().map((g) => g.id)).toEqual(['stub']);
  });

  it('throws for unknown games', () => {
    clearGames();
    expect(() => getGame('missing')).toThrow(/Unknown game/);
  });
});
