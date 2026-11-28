import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { meldGameModule, numberTile, type MeldPuzzle } from '@encore/game-meld';
import { MeldBoard } from './meld-board.js';

function puzzle(cells: MeldPuzzle['cells']): MeldPuzzle {
  return { version: 1, size: 3, cells };
}

describe('Meld board', () => {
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

  function render(board: MeldPuzzle) {
    function Harness() {
      const [state, setState] = useState(() => meldGameModule.init(board));
      return (
        <MeldBoard
          puzzle={board}
          playState={state}
          solved={meldGameModule.isSolved(state)}
          onUndo={vi.fn()}
          onMove={(move) => {
            const result = meldGameModule.applyMove(state, move);
            if (result.valid) setState(result.state);
            return result.valid;
          }}
        />
      );
    }
    act(() => root.render(<Harness />));
  }

  function press(cell: string, key: string) {
    const button = container.querySelector<HTMLButtonElement>(`[data-grid-cell="${cell}"]`)!;
    act(() => button.focus());
    act(() =>
      button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })),
    );
  }

  it('names the grid, moves focus, and merges a neighbour from the keyboard', () => {
    render(
      puzzle([
        numberTile(2),
        numberTile(2),
        null,
        numberTile(4),
        numberTile(4),
        null,
        null,
        null,
        null,
      ]),
    );
    expect(container.querySelector('[aria-label="Meld puzzle board"]')).toBeTruthy();
    const first = container.querySelector<HTMLButtonElement>('[data-grid-cell="0"]')!;
    expect(first.getAttribute('aria-label')).toMatch(/Row 1, column 1, 2/);
    press('0', 'Enter');
    expect(container.querySelector('[data-grid-cell="0"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    press('0', 'ArrowRight');
    expect(document.activeElement).toBe(container.querySelector('[data-grid-cell="1"]'));
    expect(container.querySelectorAll('[data-grid-cell][tabindex="0"]')).toHaveLength(1);
    press('1', 'Enter');
    expect(container.querySelector('[data-grid-cell="1"]')?.textContent).toBe('4');
    expect(container.querySelector('[data-grid-cell="0"]')?.textContent).toBe('');
    expect(container.textContent).toContain('tiles left');
    expect(container.textContent).not.toContain('Solved');
  });

  it('says when no merge is left', () => {
    render(puzzle([numberTile(2), numberTile(4), null, null, null, null, null, null, null]));
    expect(container.textContent).toContain('No moves left - try Undo.');
    expect(container.textContent).not.toContain('Solved');
  });
});
