import { initPlay, applyMove, type ParlancePuzzle } from '@encore/game-parlance';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParlanceBoard } from './parlance-board.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
beforeEach(() => {
  for (const name of ['localStorage', 'sessionStorage']) {
    const values = new Map<string, string>();
    vi.stubGlobal(name, {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      clear: () => values.clear(),
    });
  }
});
const puzzle: ParlancePuzzle = {
  version: 1,
  contentVersion: 1,
  targetId: 'stan1293',
  difficulty: 'easy',
  maxGuesses: 20,
};
const mounts: { root: ReturnType<typeof createRoot>; container: HTMLDivElement }[] = [];
async function mount(state = initPlay(puzzle)) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  const onMove = vi.fn();
  await act(async () =>
    root.render(
      <ParlanceBoard
        puzzle={state.puzzle}
        playState={state}
        onMove={onMove}
        onUndo={() => {}}
        solved={state.status === 'won'}
      />,
    ),
  );
  return {
    container,
    onMove,
    input: container.querySelector<HTMLInputElement>('[role="combobox"]')!,
  };
}
async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
afterEach(async () => {
  for (const { root, container } of mounts.splice(0)) {
    await act(async () => root.unmount());
    container.remove();
  }
});
describe('Parlance board', () => {
  it('records an isolate clue without inventing a family or naming the answer', async () => {
    const state = applyMove(initPlay({ ...puzzle, targetId: 'basq1248' }), { type: 'hint' }).state;
    const { container } = await mount(state);
    expect(container.querySelector('.kinship-clue')!.textContent).toContain('Language isolate');
    expect(container.querySelector('.parlance-map')!.textContent).not.toContain('Basque');
    expect(container.querySelector('[data-tree-node="__isolate__"]')).toBeNull();
  });
  it('hides the answer from the revealed tree and exposes it only after the round', async () => {
    const { container } = await mount();
    expect(container.querySelector('.parlance-map')!.textContent).not.toContain('English');
    expect(container.querySelector('.parlance-map')!.textContent).toContain('World languages');
  });
  it('submits the exact alias on Enter and supports arrow selection', async () => {
    const { container, input, onMove } = await mount();
    await type(input, 'Français');
    await act(async () =>
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    );
    expect(onMove).toHaveBeenLastCalledWith({ type: 'guess', languageId: 'stan1290' });
    await type(input, 'eng');
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })),
    );
    expect(input.getAttribute('aria-activedescendant')).toBeTruthy();
    await act(async () =>
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    );
    expect(onMove).toHaveBeenLastCalledWith({ type: 'guess', languageId: 'stan1293' });
  });
  it('submits through native option buttons and rejects repeated guesses', async () => {
    const state = applyMove(initPlay(puzzle), { type: 'guess', languageId: 'stan1290' }).state;
    const { container, input, onMove } = await mount(state);
    await type(input, 'stan1290');
    await act(async () =>
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    );
    expect(onMove).not.toHaveBeenCalled();
    expect(container.querySelector('[role="status"]')!.textContent).toContain(
      'already been guessed',
    );
    await type(input, '日本語');
    await act(async () => container.querySelector<HTMLButtonElement>('[role="option"]')!.click());
    expect(onMove).toHaveBeenCalledWith({ type: 'guess', languageId: 'nucl1643' });
  });
  it('requires confirmation for give-up and disables input after losing', async () => {
    const { container, onMove } = await mount();
    await act(async () =>
      Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Give up')!
        .click(),
    );
    expect(onMove).not.toHaveBeenCalled();
    await act(async () =>
      Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Reveal answer')!
        .click(),
    );
    expect(onMove).toHaveBeenCalledWith({ type: 'give-up' });
    const lost = applyMove(initPlay(puzzle), { type: 'give-up' }).state;
    const other = await mount(lost);
    expect(other.input.disabled).toBe(true);
    expect(other.container.querySelector('[role="status"]')!.textContent).toContain('English');
  });
  it('browses reference aliases without dispatching guesses', async () => {
    const { container, onMove } = await mount();
    const reference = container.querySelector<HTMLInputElement>('.parlance-reference input')!;
    await type(reference, 'Euskara');
    expect(container.querySelector('.parlance-reference__results')!.textContent).toContain(
      'Basque',
    );
    expect(onMove).not.toHaveBeenCalled();
  });
  it('uses Kinship layout, mobile panes, tree/table controls and language notes', async () => {
    const state = applyMove(initPlay(puzzle), { type: 'guess', languageId: 'stan1290' }).state;
    const { container } = await mount(state);
    expect(container.querySelector('.kinship-grid')).not.toBeNull();
    expect(container.querySelector('.kinship-budget strong')!.textContent).toBe('19');
    const button = (text: string) =>
      Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        (entry) => entry.textContent === text,
      )!;
    await act(async () => button('Table').click());
    expect(container.querySelector('.kinship-table')!.textContent).toContain('French');
    await act(async () =>
      container.querySelector<HTMLButtonElement>('.kinship-history-feed__btn')!.click(),
    );
    expect(container.querySelector('[aria-label="Language notes"]')!.textContent).toContain(
      'Glottolog reference for French',
    );
    expect(
      container.querySelector('.parlance-board')!.classList.contains('kinship-board--pane-list'),
    ).toBe(true);
    await act(async () =>
      container.querySelector<HTMLButtonElement>('.kinship-pane-tabs button:last-child')!.click(),
    );
    expect(
      container.querySelector('.parlance-board')!.classList.contains('kinship-board--pane-tree'),
    ).toBe(true);
  });
});
