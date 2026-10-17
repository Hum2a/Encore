import { initPlay, type StitchPlayState, type StitchPuzzle } from '@encore/game-stitch';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ZIP_PREFS_DEFAULTS,
  parseZipPrefs,
  prefsForPreset,
  saveGamePrefs,
  stitchPathThicknessForWidth,
  stitchPathWidthForThickness,
} from '../lib/game-prefs.js';
import { StitchBoard } from './stitch-board.js';
import {
  STITCH_COACH_KEY,
  dismissStitchCoach,
  ghostTail,
  isStitchCoachDismissed,
  isStitchDoubleTap,
  planStitchJump,
  stitchInkPath,
  stitchKeyAction,
  stitchPathIsInstant,
  stitchPinchEnabled,
  stitchPinchScale,
  stitchSegmentColor,
  stitchStatusLine,
} from './stitch-day.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const walled: StitchPuzzle = {
  rows: 2,
  cols: 2,
  waypoints: [
    { cell: 0, label: 1 },
    { cell: 1, label: 2 },
    { cell: 3, label: 3 },
  ],
  walls: [{ a: 0, b: 2 }],
  version: 2,
};

const openGrid: StitchPuzzle = { ...walled, walls: [] };

function installStorage() {
  const memory = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, String(value)),
    removeItem: (key: string) => void memory.delete(key),
    clear: () => memory.clear(),
    key: (index: number) => [...memory.keys()][index] ?? null,
    get length() {
      return memory.size;
    },
  });
}

describe('stitch day helpers', () => {
  beforeEach(() => {
    installStorage();
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('ghosts only the last segment while the pointer is down', () => {
    expect(ghostTail([0, 1, 2], false)).toBeNull();
    expect(ghostTail([0], true)).toBeNull();
    expect(ghostTail([0, 1, 2], true)).toEqual([1, 2]);
  });

  it('colours each segment index and keeps ink free of those hues', () => {
    expect(stitchSegmentColor(0)).not.toBe(stitchSegmentColor(1));
    expect(stitchSegmentColor(6)).toBe(stitchSegmentColor(0));
    expect(stitchInkPath('highContrast', false)).toBe(true);
    expect(stitchInkPath('default', true)).toBe(true);
    expect(stitchInkPath('default', false)).toBe(false);
  });

  it('puts path length and the next number in the status line', () => {
    expect(stitchStatusLine({ solved: false, pathLength: 3, cellCount: 25, nextLabel: 2 })).toBe(
      'Next 2. Path 3 of 25.',
    );
    expect(stitchStatusLine({ solved: true, pathLength: 25, cellCount: 25, nextLabel: 6 })).toBe(
      'Solved. Path length 25, 25 cells.',
    );
  });

  it('jumps forward only when the path is forced, and rewinds onto a number', () => {
    const start = initPlay(walled);
    expect(planStitchJump(start, 1)).toEqual({ kind: 'extend', cells: [1] });
    expect(planStitchJump(start, 3)).toEqual({ kind: 'extend', cells: [1, 3] });
    expect(planStitchJump(initPlay(openGrid), 1)).toBeNull();
    const visited: StitchPlayState = { puzzle: walled, path: [0, 1, 3] };
    expect(planStitchJump(visited, 0)).toEqual({ kind: 'backtrack', steps: 2 });
    expect(planStitchJump(visited, 3)).toBeNull();
  });

  it('maps keys to extend, retract, and a unique commit', () => {
    const start = initPlay(walled);
    expect(stitchKeyAction(start, 'ArrowRight')).toEqual({ type: 'extend', to: 1 });
    expect(stitchKeyAction(start, 'ArrowUp')).toEqual({ type: 'ignore' });
    expect(stitchKeyAction(start, 'Enter')).toEqual({ type: 'commit', to: 1 });
    expect(stitchKeyAction(start, 'Backspace')).toEqual({ type: 'backtrack' });
    expect(stitchKeyAction(initPlay(openGrid), 'Enter')).toEqual({ type: 'ignore' });
  });

  it('treats a quick second tap as a double-tap and ignores a drag', () => {
    expect(isStitchDoubleTap({ cell: 3, at: 10 }, 3, 200, false)).toBe(true);
    expect(isStitchDoubleTap({ cell: 3, at: 10 }, 3, 200, true)).toBe(false);
    expect(isStitchDoubleTap({ cell: 3, at: 10 }, 1, 200, false)).toBe(false);
    expect(isStitchDoubleTap({ cell: 3, at: 10 }, 3, 500, false)).toBe(false);
  });

  it('clamps phone pinch zoom and leaves wide viewports alone', () => {
    expect(stitchPinchEnabled(390)).toBe(true);
    expect(stitchPinchEnabled(1024)).toBe(false);
    expect(stitchPinchScale(1, 100, 200)).toBe(2);
    expect(stitchPinchScale(1, 100, 400)).toBe(2.4);
    expect(stitchPinchScale(1.5, 100, 10)).toBe(1);
  });

  it('persists coach dismiss and makes reduced motion instant', () => {
    expect(isStitchCoachDismissed()).toBe(false);
    dismissStitchCoach();
    expect(localStorage.getItem(STITCH_COACH_KEY)).toBe('1');
    expect(isStitchCoachDismissed()).toBe(true);
    expect(stitchPathIsInstant(true)).toBe(true);
    expect(stitchPathIsInstant(false)).toBe(false);
  });

  it('maps thickness onto the existing pathWidth without changing other prefs', () => {
    expect(stitchPathWidthForThickness('small')).toBe(4);
    expect(stitchPathWidthForThickness('medium')).toBe(6);
    expect(stitchPathWidthForThickness('large')).toBe(10);
    expect(stitchPathThicknessForWidth(4)).toBe('small');
    expect(stitchPathThicknessForWidth(7)).toBe('medium');
    expect(stitchPathThicknessForWidth(12)).toBe('large');
    expect(parseZipPrefs({ pathWidth: 10, correctFill: '#047857' }).pathWidth).toBe(10);
    expect(parseZipPrefs({ pathWidth: 99 })).toEqual(ZIP_PREFS_DEFAULTS);
    expect(prefsForPreset('soft').pathStyle).toBe('solid');
  });
});

describe('StitchBoard day chrome', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    installStorage();
    container = document.createElement('div');
    document.body.appendChild(container);
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    container.remove();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  async function render(props: Partial<React.ComponentProps<typeof StitchBoard>> = {}) {
    const root = createRoot(container);
    const onMove = vi.fn(() => true as boolean);
    const onUndo = vi.fn();
    await act(async () => {
      root.render(
        <StitchBoard
          puzzle={walled}
          playState={initPlay(walled)}
          onMove={onMove}
          onUndo={onUndo}
          solved={false}
          compact
          {...props}
        />,
      );
    });
    return {
      onMove,
      onUndo,
      unmount: () => act(async () => root.unmount()),
    };
  }

  it('shows the next number and a dismissible three-step coach', async () => {
    const view = await render();
    const status = container.querySelector('[data-testid="stitch-status"]');
    expect(status?.textContent).toBe('Next 2. Path 1 of 4.');
    expect(container.querySelector('.stitch-waypoint--halo')).not.toBeNull();
    expect(container.querySelector('.stitch-coach')?.textContent).toContain('Start');
    expect(container.querySelector('.encore-shake')).toBeNull();

    const next = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Next');
    await act(async () => {
      next?.click();
    });
    expect(container.querySelector('.stitch-coach')?.textContent).toContain('Through a number');

    const dismiss = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === 'Dismiss',
    );
    await act(async () => {
      dismiss?.click();
    });
    expect(localStorage.getItem(STITCH_COACH_KEY)).toBe('1');
    expect(container.querySelector('.stitch-coach')).toBeNull();
    await view.unmount();
  });

  it('extends with arrows, retracts with Backspace, and commits a unique Enter', async () => {
    const view = await render();
    const head = container.querySelector('[data-testid="stitch-cell-0-0"]') as HTMLButtonElement;
    head.focus();
    await act(async () => {
      head.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      );
    });
    expect(view.onMove).toHaveBeenCalledWith({ type: 'extend', to: 1 });

    await act(async () => {
      head.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }),
      );
    });
    expect(view.onUndo).toHaveBeenCalledTimes(1);

    view.onMove.mockClear();
    await act(async () => {
      head.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      );
    });
    expect(view.onMove).toHaveBeenCalledWith({ type: 'extend', to: 1 });
    await view.unmount();
  });

  it('shakes the illegal cell and tags thickness plus ink contrast', async () => {
    saveGamePrefs('stitch', prefsForPreset('highContrast'));
    const onMove = vi.fn(() => false as boolean);
    const view = await render({ onMove, pathWidth: 10, shakeToken: 1 });
    expect(container.querySelector('.stitch-board')?.getAttribute('data-stitch-contrast')).toBe(
      'ink',
    );
    expect(container.querySelector('.stitch-board')?.getAttribute('data-stitch-thickness')).toBe(
      'large',
    );
    expect(container.querySelector('.stitch-board')?.getAttribute('data-stitch-motion')).toBe(
      'live',
    );
    expect(container.querySelector('.encore-shake')).toBeNull();
    expect(container.querySelector('[data-testid="stitch-cell-0-0"]')?.className).toContain(
      'stitch-cell--illegal',
    );

    const head = container.querySelector('[data-testid="stitch-cell-0-0"]') as HTMLButtonElement;
    await act(async () => {
      head.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      );
    });
    expect(onMove).toHaveBeenCalledWith({ type: 'extend', to: 2 });
    expect(container.querySelector('[data-testid="stitch-cell-1-0"]')?.className).toContain(
      'stitch-cell--illegal',
    );
    await view.unmount();
  });

  it('reports path length and cell count when solved', async () => {
    const solved: StitchPlayState = { puzzle: walled, path: [0, 1, 3, 2] };
    const view = await render({ playState: solved, solved: true });
    expect(container.querySelector('[data-testid="stitch-status"]')?.textContent).toBe(
      'Solved. Path length 4, 4 cells.',
    );
    expect(container.querySelector('.stitch-coach')).toBeNull();
    await view.unmount();
  });
});
