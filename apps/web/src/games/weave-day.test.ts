import type { WeavePlayState, WeavePuzzle } from '@encore/game-weave';
import { createElement } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WEAVE_COACH_KEY,
  WEND_PATH_COLORS,
  WeaveBoard,
  classifyWeaveInvalid,
  explainKeyMiss,
  filterBankByLength,
  keyboardArrowCell,
  keyboardExtendCell,
  longestWeaveWord,
  readWeaveCoach,
  tokenSafePathTint,
  weaveResultStatus,
} from './weave-board.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const puzzle: WeavePuzzle = {
  rows: 4,
  cols: 4,
  letters: 'CARTSPOTLIONBEAR',
  words: ['CART', 'SPOT', 'LION', 'BEAR'],
  walls: [],
  version: 1,
};

const idle: WeavePlayState = { puzzle, activePath: [], completed: [] };

const mixed: WeavePuzzle = {
  rows: 2,
  cols: 4,
  letters: 'CATXCOWS',
  words: ['CAT', 'COWS'],
  walls: [],
  version: 1,
};

async function mount(
  container: HTMLDivElement,
  props: {
    puzzle: WeavePuzzle;
    playState: WeavePlayState;
    onMove?: ReturnType<typeof vi.fn>;
    solved?: boolean;
    practice?: boolean;
  },
): Promise<Root> {
  const root = createRoot(container);
  await act(async () => {
    root.render(
      createElement(WeaveBoard, {
        puzzle: props.puzzle,
        playState: props.playState,
        onMove: props.onMove ?? vi.fn(),
        onUndo: vi.fn(),
        solved: props.solved ?? false,
        ...(props.practice ? { practice: true } : {}),
      }),
    );
  });
  return root;
}

describe('weave day helpers', () => {
  it('names not in list, reused cell, and wrong length', () => {
    expect(classifyWeaveInvalid(puzzle, idle, 1)).toBe('not-in-list');
    const found: WeavePlayState = {
      puzzle,
      activePath: [],
      completed: [{ word: 'CART', path: [0, 1, 2, 3] }],
    };
    expect(classifyWeaveInvalid(puzzle, found, 0)).toBe('reused-cell');
    const overlong: WeavePlayState = {
      puzzle,
      activePath: [0, 1, 2, 3],
      completed: [],
    };
    expect(classifyWeaveInvalid(puzzle, overlong, 7)).toBe('wrong-length');
    expect(explainKeyMiss(puzzle, found, 'C', null)).toBe('reused-cell');
    expect(explainKeyMiss(puzzle, idle, 'Q', null)).toBe('not-in-list');
  });

  it('keeps path tints distinct and mixed into the surface token', () => {
    expect(new Set(WEND_PATH_COLORS).size).toBe(WEND_PATH_COLORS.length);
    const a = tokenSafePathTint(WEND_PATH_COLORS[0]);
    const b = tokenSafePathTint(WEND_PATH_COLORS[1]);
    expect(a).toContain('--encore-surface');
    expect(a).not.toBe(b);
  });

  it('filters the bank by length and reports the longest found word', () => {
    const slots = [
      { word: 'CAT', puzzleIndex: 0 },
      { word: 'COWS', puzzleIndex: 1 },
    ];
    expect(filterBankByLength(slots, 'all')).toHaveLength(2);
    expect(filterBankByLength(slots, 3).map((slot) => slot.word)).toEqual(['CAT']);
    expect(
      longestWeaveWord([
        { word: 'CAT', path: [] },
        { word: 'COWS', path: [] },
      ]),
    ).toBe('COWS');
    expect(weaveResultStatus(1, 2, 'COWS')).toBe('1 / 2 words, longest COWS');
    expect(weaveResultStatus(0, 2, null)).toBe('0 / 2 words');
  });

  it('enters the focused word length from the keyboard', () => {
    const state: WeavePlayState = { puzzle: mixed, activePath: [], completed: [] };
    expect(keyboardExtendCell(mixed, state, 'C', null)).toBe(0);
    expect(keyboardExtendCell(mixed, state, 'C', 4)).toBe(4);
    const started: WeavePlayState = { puzzle: mixed, activePath: [4], completed: [] };
    expect(keyboardArrowCell(mixed, started, 'ArrowRight', 4)).toBe(5);
    expect(explainKeyMiss(mixed, state, 'C', 9)).toBe('wrong-length');
  });

  it('reads the first-run coach key', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
    };
    expect(readWeaveCoach(storage, 0)).toBe('trace');
    expect(readWeaveCoach(storage, 1)).toBe('cover');
    store.set(WEAVE_COACH_KEY, '1');
    expect(readWeaveCoach(storage, 0)).toBe('done');
  });
});

describe('WeaveBoard day QoL', () => {
  let container: HTMLDivElement;
  const store = new Map<string, string>();

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    });
  });

  it('flashes why a letter cannot extend the path', async () => {
    const root = await mount(container, { puzzle, playState: idle });
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Q' }));
    });
    expect(container.querySelector('.weave-reject')?.textContent).toBe('Not in the list');

    const found: WeavePlayState = {
      puzzle,
      activePath: [],
      completed: [{ word: 'CART', path: [0, 1, 2, 3] }],
    };
    await act(async () => {
      root.render(
        createElement(WeaveBoard, {
          puzzle,
          playState: found,
          onMove: vi.fn(),
          onUndo: vi.fn(),
          solved: false,
        }),
      );
    });
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'C' }));
    });
    expect(container.querySelector('.weave-reject')?.textContent).toBe('Reused cell');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('filters practice words by length', async () => {
    const play: WeavePlayState = { puzzle: mixed, activePath: [], completed: [] };
    const root = await mount(container, { puzzle: mixed, playState: play, practice: true });
    const three = [
      ...container.querySelectorAll<HTMLButtonElement>('.weave-length-filter__btn'),
    ].find((button) => button.textContent === '3');
    await act(async () => {
      three?.click();
    });
    const labels = [...container.querySelectorAll('.weave-wordbank__len')].map(
      (node) => node.textContent,
    );
    expect(labels).toEqual(['3 letters']);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('types the focused word and shows found / total plus the longest word', async () => {
    const onMove = vi.fn().mockReturnValue(true);
    const root = createRoot(container);
    const play: WeavePlayState = { puzzle: mixed, activePath: [], completed: [] };
    await act(async () => {
      root.render(
        createElement(WeaveBoard, {
          puzzle: mixed,
          playState: play,
          onMove,
          onUndo: vi.fn(),
          solved: false,
        }),
      );
    });
    const four = container.querySelector<HTMLButtonElement>(
      '[aria-label="4-letter word, not yet found"]',
    );
    await act(async () => {
      four?.click();
    });
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }));
    });
    expect(onMove).toHaveBeenCalledWith({ type: 'extend', to: 4 });

    const started: WeavePlayState = { puzzle: mixed, activePath: [4], completed: [] };
    await act(async () => {
      root.render(
        createElement(WeaveBoard, {
          puzzle: mixed,
          playState: started,
          onMove,
          onUndo: vi.fn(),
          solved: false,
        }),
      );
    });
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    expect(onMove).toHaveBeenCalledWith({ type: 'extend', to: 5 });

    const found: WeavePlayState = {
      puzzle: mixed,
      activePath: [],
      completed: [
        { word: 'CAT', path: [0, 1, 2] },
        { word: 'COWS', path: [4, 5, 6, 7] },
      ],
    };
    await act(async () => {
      root.render(
        createElement(WeaveBoard, {
          puzzle: mixed,
          playState: found,
          onMove,
          onUndo: vi.fn(),
          solved: true,
        }),
      );
    });
    expect(container.querySelector('.weave-board__status')?.textContent).toBe(
      '2 / 2 words, longest COWS',
    );
    const tints = [...container.querySelectorAll('[data-tint]')].map((node) =>
      node.getAttribute('data-tint'),
    );
    expect(new Set(tints)).toEqual(new Set(['0', '1']));

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('coaches a short word, then full cover, under encore:weave-coach', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(WeaveBoard, {
          puzzle,
          playState: idle,
          onMove: vi.fn(),
          onUndo: vi.fn(),
          solved: false,
        }),
      );
    });
    expect(container.querySelector('.weave-coach')?.textContent).toContain(
      'Trace one short word (4 letters)',
    );
    await act(async () => {
      container.querySelector<HTMLButtonElement>('.weave-coach__btn')?.click();
    });
    expect(localStorage.getItem(WEAVE_COACH_KEY)).toBe('1');
    expect(container.querySelector('.weave-coach')).toBeNull();
    await act(async () => {
      root.unmount();
    });

    localStorage.removeItem(WEAVE_COACH_KEY);
    const next = createRoot(container);
    await act(async () => {
      next.render(
        createElement(WeaveBoard, {
          puzzle,
          playState: idle,
          onMove: vi.fn(),
          onUndo: vi.fn(),
          solved: false,
        }),
      );
    });
    const found: WeavePlayState = {
      puzzle,
      activePath: [],
      completed: [{ word: 'CART', path: [0, 1, 2, 3] }],
    };
    await act(async () => {
      next.render(
        createElement(WeaveBoard, {
          puzzle,
          playState: found,
          onMove: vi.fn(),
          onUndo: vi.fn(),
          solved: false,
        }),
      );
    });
    expect(container.querySelector('.weave-coach')?.textContent).toContain('Cover the whole board');
    expect(localStorage.getItem(WEAVE_COACH_KEY)).toBe('cover');

    await act(async () => {
      next.unmount();
    });
    container.remove();
  });

  it('lets the page pan vertically when a drag starts on the board', async () => {
    const root = await mount(container, { puzzle, playState: idle });
    const grid = container.querySelector<HTMLElement>('.weave-board__grid');
    expect(grid?.style.touchAction).toBe('pan-y');
    expect(grid?.className).not.toContain('touch-none');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
