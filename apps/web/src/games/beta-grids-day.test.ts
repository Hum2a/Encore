import { describe, expect, it } from 'vitest';
import {
  BETA_RULES,
  BETA_RULES_KEYS,
  balanceOverHalf,
  changedLetterLabel,
  classifyRungStep,
  crestGhostCells,
  digitRemaining,
  dismissRules,
  focusHouse,
  lineBalance,
  namedChangeCopy,
  rulesDismissed,
  sameDigitCells,
  threeInARowCells,
  type RulesStorage,
} from './beta-grids-day.js';

const UNICODE_DASH = /[\u2010-\u2015]/;

describe('beta rules copy', () => {
  it('uses the dismiss keys and ascii hyphens only', () => {
    expect(BETA_RULES_KEYS).toEqual({
      lattice: 'encore:lattice-rules',
      polar: 'encore:polar-rules',
      crest: 'encore:crest-rules',
      rung: 'encore:rung-rules',
      needle: 'encore:needle-rules',
    });
    for (const steps of Object.values(BETA_RULES)) {
      expect(steps.join(' ')).not.toMatch(UNICODE_DASH);
    }
  });

  it('remembers a dismissed rules card', () => {
    const memory = new Map<string, string>();
    const storage: RulesStorage = {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => {
        memory.set(key, value);
      },
    };
    expect(rulesDismissed(storage, BETA_RULES_KEYS.polar)).toBe(false);
    dismissRules(storage, BETA_RULES_KEYS.polar);
    expect(rulesDismissed(storage, BETA_RULES_KEYS.polar)).toBe(true);
    expect(rulesDismissed(null, BETA_RULES_KEYS.polar)).toBe(false);
  });
});

describe('lattice helpers', () => {
  it('counts how many of a digit are still open', () => {
    const board = Array.from({ length: 36 }, () => 0);
    board[0] = 1;
    board[8] = 1;
    expect(digitRemaining(board, 1)).toBe(4);
    expect(digitRemaining(board, 3)).toBe(6);
  });

  it('lists every cell with the focused digit', () => {
    const board = [2, 0, 2, 1];
    expect(sameDigitCells(board, 2)).toEqual([0, 2]);
    expect(sameDigitCells(board, 0)).toEqual([]);
  });

  it('highlights the row, column, and box of the focused cell', () => {
    const house = focusHouse(0);
    expect(house.has(0)).toBe(true);
    expect(house.has(5)).toBe(true);
    expect(house.has(30)).toBe(true);
    expect(house.has(8)).toBe(true);
    expect(house.has(11)).toBe(false);
  });
});

describe('polar helpers', () => {
  it('counts ink and open along a row', () => {
    const board = Array.from({ length: 36 }, () => 0);
    board[0] = 1;
    board[1] = 2;
    const balance = lineBalance(board, 6, 'row', 0);
    expect(balance).toEqual({ ink: 1, open: 1, half: 3 });
    expect(balanceOverHalf(balance)).toBe(false);
    expect(balanceOverHalf({ ink: 4, open: 0, half: 3 })).toBe(true);
  });

  it('warns once three identical tiles sit in a line', () => {
    const board = Array.from({ length: 36 }, () => 0);
    board[0] = 1;
    board[1] = 1;
    expect(threeInARowCells(board, 6)).toEqual([]);
    board[2] = 1;
    expect(threeInARowCells(board, 6).sort((a, b) => a - b)).toEqual([0, 1, 2]);
  });
});

describe('crest ghosts', () => {
  it('ghosts empty cells attacked by a mark', () => {
    const board = Array.from({ length: 25 }, () => 0);
    board[0] = 1;
    const ghost = crestGhostCells(board, 5);
    expect(ghost.has(0)).toBe(false);
    expect(ghost.has(1)).toBe(true);
    expect(ghost.has(5)).toBe(true);
    expect(ghost.has(6)).toBe(true);
    expect(ghost.has(7)).toBe(false);
  });
});

describe('rung step copy', () => {
  it('shows the letter that changes between steps', () => {
    expect(changedLetterLabel('COLD', 'CORD')).toBe('L to R');
    expect(changedLetterLabel('COLD', 'COLD')).toBe('');
  });

  it('names both letters when a step changes two', () => {
    const miss = classifyRungStep('COLD', 'CARD', '', true);
    expect(miss.kind).toBe('distance');
    expect(miss.kind === 'distance' ? miss.copy : '').toBe(
      namedChangeCopy([
        { index: 1, from: 'O', to: 'A' },
        { index: 2, from: 'L', to: 'R' },
      ]),
    );
    expect(miss.kind === 'distance' ? miss.copy : '').toContain('O to A');
    expect(miss.kind === 'distance' ? miss.copy : '').toContain('L to R');
  });

  it('uses different copy for a dictionary miss and a distance miss', () => {
    const missing = classifyRungStep('COLD', 'ZZZZ', '', false);
    const distance = classifyRungStep('COLD', 'COLD', '', true);
    expect(missing.kind).toBe('dictionary');
    expect(distance.kind).toBe('distance');
    expect(missing.kind === 'dictionary' ? missing.copy : '').toBe('Not in the word list.');
    expect(distance.kind === 'distance' ? distance.copy : '').toBe(
      'Change exactly one letter from the rung above.',
    );
    expect(missing.kind === 'dictionary' ? missing.copy : '').not.toBe(
      distance.kind === 'distance' ? distance.copy : '',
    );
  });

  it('accepts a single-letter dictionary step', () => {
    expect(classifyRungStep('COLD', 'CORD', '', true).kind).toBe('ok');
  });
});
