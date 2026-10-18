import { act, useState, type ComponentType } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyGameModule } from '@encore/engine-core';
import { latticeGameModule } from '@encore/game-lattice';
import { polarGameModule } from '@encore/game-polar';
import { crestGameModule } from '@encore/game-crest';
import type { GameBoardProps } from './registry.js';
import { LatticeBoard } from './lattice-board.js';
import { PolarBoard } from './polar-board.js';
import { CrestBoard } from './crest-board.js';

const cases = [
  { name: 'Lattice', module: latticeGameModule, Board: LatticeBoard, key: '1', value: '1' },
  { name: 'Polar', module: polarGameModule, Board: PolarBoard, key: '2', value: 'open' },
  { name: 'Crest', module: crestGameModule, Board: CrestBoard, key: ' ', value: 'mark' },
];

describe('beta grid keyboard and accessible state', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  for (const item of cases) {
    it(`${item.name}: navigates cells and changes an editable value through the reducer`, () => {
      const mod = item.module as AnyGameModule;
      const Board = item.Board as ComponentType<GameBoardProps>;
      const { puzzle } = mod.generate({ seed: 'grid-accessibility', difficulty: 'easy' });
      const help = vi.fn();
      function Harness() {
        const [state, setState] = useState(() => mod.init(puzzle));
        return (
          <Board
            puzzle={puzzle}
            playState={state}
            solved={mod.isSolved(state)}
            compact
            onHelpVisibilityChange={help}
            onUndo={vi.fn()}
            onMove={(move) => {
              const result = mod.applyMove(state, move);
              if (result.valid) setState(result.state);
              return result.valid;
            }}
          />
        );
      }
      act(() => root.render(<Harness />));
      expect(help).toHaveBeenLastCalledWith(true);
      const dismiss = [...container.querySelectorAll('button')].find(
        (b) => b.textContent === 'Got it',
      )!;
      act(() => dismiss.click());
      expect(help).toHaveBeenLastCalledWith(false);
      const first = container.querySelector<HTMLButtonElement>('[data-grid-cell="0"]')!;
      expect(first.getAttribute('aria-label')).toMatch(/Row 1, column 1, .* (given|editable)/);
      act(() => first.focus());
      act(() =>
        first.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
        ),
      );
      expect(document.activeElement).toBe(container.querySelector('[data-grid-cell="1"]'));
      expect(container.querySelectorAll('[data-grid-cell][tabindex="0"]')).toHaveLength(1);
      const editable = container.querySelector<HTMLButtonElement>(
        '[data-grid-cell][aria-label*="editable"]',
      )!;
      act(() => editable.focus());
      act(() =>
        editable.dispatchEvent(
          new KeyboardEvent('keydown', { key: item.key, bubbles: true, cancelable: true }),
        ),
      );
      expect(editable.getAttribute('aria-label')).toContain(item.value);
      expect(
        [...container.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Undo'),
      ).toBe(false);
      expect(
        [...container.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Reset'),
      ).toBe(false);
    });
  }
});
