import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AdminSummitSetBuilder } from './summit-set-builder.js';
import { WORKSPACE_KEY } from './set-builder-workspace.js';

vi.mock('./shell.js', () => ({
  AdminPage: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock('@encore/game-summit', () => ({
  NATURES: { serious: {} },
  RULESET_IDS: ['gen3', 'gen4'],
  STAT_IDS: ['hp', 'atk', 'def', 'spa', 'spd', 'spe'],
  statLabel: (s: string) => s,
}));
vi.mock('@encore/game-summit/smogon', () => ({
  smogonFormats: (gen: string) => [
    { id: `${gen}ou`, label: 'OU' },
    { id: `${gen}uu`, label: 'UU' },
  ],
}));
const api = vi.hoisted(() => ({ summitSmogonSets: vi.fn() }));
vi.mock('../../lib/admin-api.js', () => ({ adminApi: api }));
vi.mock('@encore/game-summit/admin-legality', () => ({
  loadAdminLegality: async () => ({}),
  legalSpecies: () => [
    {
      id: 'glalie',
      name: 'Glalie',
      types: ['Ice'],
      abilities: [{ id: 'innerfocus', name: 'Inner Focus' }],
      moves: [{ id: 'icebeam', name: 'Ice Beam' }],
    },
  ],
  legalItems: () => [],
  customSetProblems: () => [],
  customSetShowdown: () => 'Glalie\n- Ice Beam',
  reviewImportedSets: (text: string) =>
    text
      .split('\n\n')
      .map((showdown) => ({
        species: showdown.split('\n')[0],
        showdown,
        problems: showdown.includes('Spore') ? ['Illegal move'] : [],
      })),
}));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  vi.clearAllMocks();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
const open = async () => {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <AdminSummitSetBuilder />
      </MemoryRouter>,
    );
  });
};
function button(name: string, parent: ParentNode = container) {
  const result = [...parent.querySelectorAll<HTMLButtonElement>('button')].find(
    (el) => el.textContent?.trim() === name,
  );
  if (!result) throw new Error(`Missing button: ${name}`);
  return result;
}
async function click(name: string, parent: ParentNode = container) {
  await act(async () => button(name, parent).click());
}
async function change(selector: string, value: string) {
  const element = container.querySelector<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >(selector)!;
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : element instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
    element.dispatchEvent(
      new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
    );
  });
}
const cart = () => container.querySelector<HTMLElement>('[aria-label="Cart"]')!;
const pasteSelector = '[aria-label="Import sets"] textarea';

it('bulk-adds legal sets, skips duplicates, supports remove/undo and restores the cart', async () => {
  await open();
  await click('Import');
  await change(pasteSelector, 'Glalie\n- Ice Beam\n\nGlalie\n- Ice Beam\n\nPikachu\n- Spore');
  await click('Check sets');
  await click('Add all ready (2)');
  expect(cart().querySelector('h2')!.textContent).toBe('Cart (1)');
  expect(container.textContent).toContain('Already in cart');
  await click('Remove', cart());
  expect(cart().querySelector('h2')!.textContent).toBe('Cart (0)');
  await click('Undo last cart action', cart());
  expect(cart().querySelector('h2')!.textContent).toBe('Cart (1)');
  expect(JSON.parse(localStorage.getItem(WORKSPACE_KEY)!).cart).toHaveLength(1);
  await act(async () => root.unmount());
  root = createRoot(container);
  await open();
  expect(cart().querySelector('h2')!.textContent).toBe('Cart (1)');
});
it('invalidates edited imports and supports EV presets and Enter search', async () => {
  await open();
  await change('[aria-label="Search the dex"]', 'gla');
  await act(async () =>
    container
      .querySelector('[aria-label="Search the dex"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  );
  await click('Physical sweeper');
  expect(container.querySelector<HTMLInputElement>('[aria-label="atk EVs"]')!.value).toBe('252');
  expect(container.textContent).toContain('2 EVs remaining');
  await click('Import');
  await change(pasteSelector, 'Glalie\n- Ice Beam');
  await click('Check sets');
  expect(button('Add all ready (1)')).toBeTruthy();
  await change(pasteSelector, 'Glalie\n- Spore');
  expect(container.textContent).not.toContain('Add all ready');
});
it('discards a late Smogon response after the selected format changes', async () => {
  let resolve!: (value: unknown) => void;
  api.summitSmogonSets.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  await open();
  await change('[aria-label="Search the dex"]', 'gla');
  await act(async () =>
    container
      .querySelector('[aria-label="Search the dex"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  );
  await click('Smogon');
  await click('Load sets');
  await change('[aria-label="Smogon sets"] select', 'gen3uu');
  await act(async () => resolve({ sets: [{ name: 'Stale set', showdown: 'Glalie\n- Ice Beam' }] }));
  expect(container.textContent).not.toContain('Glalie: Stale set');
});
