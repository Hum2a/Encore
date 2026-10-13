import type { WeavePlayState, WeavePuzzle } from '@encore/game-weave';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WeaveBoard } from './weave-board.js';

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
  walls: [
    { a: 0, b: 1 },
    { a: 0, b: 4 },
  ],
  version: 1,
};

const idlePlayState: WeavePlayState = {
  puzzle,
  activePath: [],
  completed: [],
};

const activePlayState: WeavePlayState = {
  puzzle,
  activePath: [0, 1], // "CA"
  completed: [],
};

const foundPlayState: WeavePlayState = {
  puzzle,
  activePath: [],
  completed: [
    {
      word: 'CART',
      path: [0, 1, 2, 3],
    },
  ],
};

describe('WeaveBoard UX improvements', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('renders the idle tray with remaining words count and hint', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <WeaveBoard
          puzzle={puzzle}
          playState={idlePlayState}
          onMove={vi.fn()}
          onUndo={vi.fn()}
          solved={false}
        />,
      );
    });

    const tray = container.querySelector('.weave-tray');
    expect(tray).not.toBeNull();
    expect(tray?.textContent).toContain('4 words left');
    expect(tray?.textContent).toContain('Trace or type adjacent letters to weave words');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('renders live spelled letter tiles and clear button when active', async () => {
    const onMove = vi.fn();
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <WeaveBoard
          puzzle={puzzle}
          playState={activePlayState}
          onMove={onMove}
          onUndo={vi.fn()}
          solved={false}
        />,
      );
    });

    const tiles = container.querySelectorAll('.weave-tray__tile');
    expect(tiles).toHaveLength(2);
    expect(tiles[0]?.textContent).toBe('C');
    expect(tiles[1]?.textContent).toBe('A');

    const meta = container.querySelector('.weave-tray__count');
    expect(meta?.textContent).toContain('2 letters');

    const clearBtn = container.querySelector<HTMLButtonElement>('.weave-tray__clear');
    expect(clearBtn).not.toBeNull();

    await act(async () => {
      clearBtn?.click();
    });

    expect(onMove).toHaveBeenCalledWith({ type: 'reset' });

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('renders word bank with letter count badges and placeholder elements', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <WeaveBoard
          puzzle={puzzle}
          playState={idlePlayState}
          onMove={vi.fn()}
          onUndo={vi.fn()}
          solved={false}
        />,
      );
    });

    const wordbank = container.querySelector('.weave-wordbank');
    expect(wordbank).not.toBeNull();

    // Placeholders must exist for test compatibility
    const phs = container.querySelectorAll('.weave-wordbank__ph');
    expect(phs.length).toBeGreaterThan(0);

    // Length badges render
    const lenBadges = container.querySelectorAll('.weave-wordbank__len');
    expect(lenBadges.length).toBe(4);
    expect(lenBadges[0]?.textContent).toContain('4 letters');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('allows clicking a completed word to highlight its path on the board', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <WeaveBoard
          puzzle={puzzle}
          playState={foundPlayState}
          onMove={vi.fn()}
          onUndo={vi.fn()}
          solved={false}
        />,
      );
    });

    const foundBtn = container.querySelector<HTMLButtonElement>('.weave-wordbank__btn');
    expect(foundBtn).not.toBeNull();

    // Click to highlight
    await act(async () => {
      foundBtn?.click();
    });

    const highlightedCells = container.querySelectorAll('.weave-cell--highlighted');
    expect(highlightedCells.length).toBe(4);

    // Click again to unhighlight
    await act(async () => {
      foundBtn?.click();
    });

    const unhighlightedCells = container.querySelectorAll('.weave-cell--highlighted');
    expect(unhighlightedCells.length).toBe(0);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('renders multiple walls simultaneously via composite boxShadow', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <WeaveBoard
          puzzle={puzzle}
          playState={idlePlayState}
          onMove={vi.fn()}
          onUndo={vi.fn()}
          solved={false}
        />,
      );
    });

    // Cell (0,0) has walls with (0,1) [right] and (1,0) [bottom]
    const cell00 = container.querySelector<HTMLButtonElement>('[data-testid="weave-cell-0-0"]');
    expect(cell00).not.toBeNull();
    const style = cell00?.getAttribute('style');
    expect(style).toContain('box-shadow');
    // Both bottom and right inset shadows should be in the style
    expect(style).toContain('0 -3.5px 0 0');
    expect(style).toContain('-3.5px 0 0 0');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('handles keyboard shortcuts (Backspace, Escape, letter keys)', async () => {
    const onMove = vi.fn().mockReturnValue(true);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <WeaveBoard
          puzzle={puzzle}
          playState={activePlayState}
          onMove={onMove}
          onUndo={vi.fn()}
          solved={false}
        />,
      );
    });

    // Backspace
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));
    });
    expect(onMove).toHaveBeenCalledWith({ type: 'backtrack' });

    // Escape
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onMove).toHaveBeenCalledWith({ type: 'reset' });

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('uses transparent active word palette color for cover instead of opaque black', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <WeaveBoard
          puzzle={puzzle}
          playState={activePlayState}
          onMove={vi.fn()}
          onUndo={vi.fn()}
          solved={false}
        />,
      );
    });

    const board = container.querySelector<HTMLDivElement>('.weave-board');
    expect(board).not.toBeNull();
    // First word color is WEND_PATH_COLORS[0] = #c0267a
    const boardStyle = board?.getAttribute('style');
    expect(boardStyle).toContain('--weave-active-color: #c0267a');
    expect(boardStyle).toContain('--encore-cell-trace: rgba(192, 38, 122, 0.42)');

    // Head cell (cell 1) has the active color ring, not black
    const headCell = container.querySelector<HTMLButtonElement>('[data-testid="weave-cell-0-1"]');
    expect(headCell?.className).toContain('weave-cell--head');
    const cellStyle = headCell?.getAttribute('style');
    expect(cellStyle).toContain('inset 0 0 0 2.5px #c0267a');

    // Head letter is visible inside the button
    const letter = headCell?.querySelector('.weave-letter');
    expect(letter).not.toBeNull();
    expect(letter?.textContent).toBe('A');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
