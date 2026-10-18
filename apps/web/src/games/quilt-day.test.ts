import type { QuiltPlayState, QuiltPuzzle, Rect } from '@encore/game-quilt';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QuiltBoard } from './quilt-board.js';
import {
  QUILT_COACH_COPY,
  QUILT_COACH_KEY,
  QUILT_SHADE_KEY,
  moveAnchor,
  quiltAreaReadout,
  quiltCoachStep,
  quiltShareGrid,
  quiltSharedCells,
  quiltTapAction,
  readQuiltCoachDismissed,
  readQuiltShade,
} from './quilt-board.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const memory = new Map<string, string>();

vi.stubGlobal('localStorage', {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value);
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
  clear: () => {
    memory.clear();
  },
  key: (index: number) => [...memory.keys()][index] ?? null,
  get length() {
    return memory.size;
  },
});

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

HTMLCanvasElement.prototype.getContext = (() =>
  null) as typeof HTMLCanvasElement.prototype.getContext;

const puzzle: QuiltPuzzle = {
  rows: 3,
  cols: 3,
  clues: [
    { cell: 0, size: 4, shape: 'square' },
    { cell: 2, size: 2, shape: 'wide' },
    { cell: 8, size: null, shape: 'any' },
  ],
  version: 1,
};

const block: Rect = { r0: 0, c0: 0, r1: 1, c1: 1 };

function play(
  regions: QuiltPlayState['regions'],
  extra: Partial<QuiltPlayState> = {},
): QuiltPlayState {
  return {
    puzzle,
    regions,
    selected: null,
    history: [],
    ...extra,
  };
}

describe('quilt day helpers', () => {
  it('QU07 names the clue when the area is too big or too small', () => {
    expect(quiltAreaReadout(2, 6, 4)).toBe('Clue 2 is too big (6 of 4)');
    expect(quiltAreaReadout(3, 1, 4)).toBe('Clue 3 is too small (1 of 4)');
    expect(quiltAreaReadout(1, 4, 4)).toBe('Clue 1: 4 of 4');
    expect(quiltAreaReadout(1, 3, null)).toBe('Clue 1: area 3');
  });

  it('QU10 shares block sizes and omits rectangle coordinates', () => {
    const text = quiltShareGrid(puzzle.rows, puzzle.cols, [block, null, null]);
    expect(text).toBe('4 4 -\n4 4 -\n- - -');
    expect(text).not.toMatch(/\d,\d/);
    expect(text).not.toMatch(/r0|c0/);
  });

  it('QU03 lists shared cells for a hatch, not a colour name', () => {
    const other: Rect = { r0: 0, c0: 1, r1: 0, c1: 2 };
    expect(quiltSharedCells({ r0: 0, c0: 0, r1: 1, c1: 1 }, [null, other, null], 0)).toEqual([
      { row: 0, col: 1 },
    ]);
  });

  it('QU04 clears only on a second tap of a placed rectangle', () => {
    expect(quiltTapAction({ moved: false, hadRect: true, wasSelected: false })).toBe('keep');
    expect(quiltTapAction({ moved: false, hadRect: true, wasSelected: true })).toBe('clear');
    expect(quiltTapAction({ moved: true, hadRect: true, wasSelected: true })).toBe('stamp');
  });

  it('QU06 moves the anchor inside the grid', () => {
    expect(moveAnchor({ row: 0, col: 0 }, 'ArrowUp', 3, 3)).toEqual({ row: 0, col: 0 });
    expect(moveAnchor({ row: 0, col: 0 }, 'ArrowRight', 3, 3)).toEqual({ row: 0, col: 1 });
    expect(moveAnchor({ row: 2, col: 2 }, 'ArrowDown', 3, 3)).toEqual({ row: 2, col: 2 });
  });

  it('QU08 and QU09 default shade off and coach through one rectangle then overlap', () => {
    expect(readQuiltShade(() => null)).toBe(false);
    expect(readQuiltShade((key) => (key === QUILT_SHADE_KEY ? 'on' : null))).toBe(true);
    expect(readQuiltCoachDismissed(() => null)).toBe(false);
    expect(quiltCoachStep(false, 0)).toBe('rectangle');
    expect(quiltCoachStep(false, 1)).toBe('overlap');
    expect(quiltCoachStep(true, 0)).toBeNull();
    expect(QUILT_COACH_COPY.overlap).toBe('Rectangles cannot share a cell.');
  });
});

describe('QuiltBoard day chrome', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    memory.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  async function render(state: QuiltPlayState, solved = false, hosted = false) {
    const onMove = vi.fn(() => true);
    const onUndo = vi.fn();
    const root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(QuiltBoard, {
          puzzle,
          playState: state,
          onMove,
          onUndo,
          solved,
          compact: hosted,
        }),
      );
    });
    return { root, onMove, onUndo };
  }

  it('dims a placed clue chip, sticks the tray class, and shows the share grid', async () => {
    const { root } = await render(
      play([block, null, null], { history: [puzzle.clues.map(() => null)] }),
    );
    const chips = container.querySelectorAll('.quilt-day__chip');
    expect(chips[0]?.classList.contains('quilt-day__chip--placed')).toBe(true);
    expect(chips[1]?.classList.contains('quilt-day__chip--placed')).toBe(false);
    expect(container.querySelector('.quilt-day__tray')).not.toBeNull();
    expect(container.querySelector('.quilt-day__share')?.textContent).toContain('4 4 -');
    expect(container.querySelector('[data-quilt-shade]')?.getAttribute('data-quilt-shade')).toBe(
      'off',
    );
    expect(container.textContent).toContain(QUILT_COACH_COPY.overlap);
    await act(async () => {
      root.unmount();
    });
  });

  it('undoes one rectangle without sending reset, and dismisses the coach', async () => {
    const { root, onMove, onUndo } = await render(play([null, null, null]));
    expect(container.textContent).toContain(QUILT_COACH_COPY.rectangle);
    const undo = container.querySelector('.quilt-day__undo') as HTMLButtonElement;
    expect(undo.disabled).toBe(true);
    const dismiss = container.querySelector('.quilt-day__coach-dismiss') as HTMLButtonElement;
    await act(async () => {
      dismiss.click();
    });
    expect(memory.get(QUILT_COACH_KEY)).toBe('dismissed');
    expect(container.querySelector('.quilt-day__coach')).toBeNull();
    expect(onUndo).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'reset' }));
    await act(async () => {
      root.unmount();
    });
  });

  it('stores shade-by-clue only after the player opts in', async () => {
    const { root, onUndo } = await render(
      play([block, null, null], { history: [[null, null, null]] }),
    );
    const box = container.querySelector('.quilt-day__shade input') as HTMLInputElement;
    expect(box.checked).toBe(false);
    await act(async () => {
      box.click();
    });
    expect(memory.get(QUILT_SHADE_KEY)).toBe('on');
    expect(container.querySelector('[data-quilt-shade]')?.getAttribute('data-quilt-shade')).toBe(
      'on',
    );
    expect(container.querySelector('.quilt-cell--shade')).not.toBeNull();
    const undo = container.querySelector('.quilt-day__undo') as HTMLButtonElement;
    await act(async () => {
      undo.click();
    });
    expect(onUndo).toHaveBeenCalledOnce();
    await act(async () => {
      root.unmount();
    });
  });
  it('leaves hosted Undo to the shell while keeping shade controls', async () => {
    const { root } = await render(play([null, null, null]), false, true);
    expect(container.querySelector('.quilt-day__undo')).toBeNull();
    expect(container.querySelector('.quilt-day__shade input')).not.toBeNull();
    await act(async () => root.unmount());
  });
  it('resizes a focused tray clue with Enter, arrows, and Enter', async () => {
    const { root, onMove } = await render(play([null, null, null]), false, true);
    const clue = container.querySelector<HTMLButtonElement>('.quilt-day__chip')!;
    await act(async () => clue.focus());
    for (const key of ['Enter', 'ArrowRight', 'ArrowDown', 'Enter']) {
      await act(async () =>
        clue.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })),
      );
    }
    expect(onMove).toHaveBeenCalledWith({ type: 'setRect', clueIndex: 0, rect: block });
    await act(async () => root.unmount());
  });
});
