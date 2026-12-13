import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const billing = vi.hoisted(() => ({
  fetchEntitlement: vi.fn(async () => ({ billingEnabled: false, entitled: false })),
}));
vi.mock('../../lib/billing-api.js', () => billing);

const { SummitSandbox } = await import('./sandbox-page.js');
const { sandboxAccess } = await import('./summit-helpers.js');

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
});

async function render() {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <SummitSandbox game="summit" />
      </MemoryRouter>,
    );
  });
  await act(async () => {});
}

const button = (name: string) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);

describe('sandbox access', () => {
  it('is open without billing or with Premium, locked otherwise', () => {
    expect(sandboxAccess({ billingEnabled: false, entitled: false })).toBe('open');
    expect(sandboxAccess({ billingEnabled: true, entitled: true })).toBe('open');
    expect(sandboxAccess({ billingEnabled: true, entitled: false })).toBe('locked');
  });

  it('shows the Premium notice when locked', async () => {
    billing.fetchEntitlement.mockResolvedValueOnce({ billingEnabled: true, entitled: false });
    await render();
    expect(container.textContent).toContain('part of Encore Premium');
    expect(container.querySelector('.summit-sandbox__pool')).toBeNull();
  });
  it('offers retry instead of opening Premium modes when access cannot be checked', async () => {
    billing.fetchEntitlement.mockRejectedValueOnce(new Error('offline'));
    await render();
    expect(container.textContent).toContain('Could not check free battle access');
    expect(container.querySelector('.summit-sandbox__pool')).toBeNull();
    expect(button('Try again')).toBeTruthy();
  });
});

describe('sandbox builder', () => {
  it('picks up to six, in order, then moves on to the lead', async () => {
    await render();
    const sets = [...container.querySelectorAll<HTMLButtonElement>('.summit-sandbox__set')];
    expect(sets.length).toBeGreaterThan(6);
    expect(button('Choose your lead')?.disabled).toBe(true);
    await act(async () => {
      for (const set of sets.slice(0, 7)) set.click();
    });
    expect(sets.filter((s) => s.getAttribute('aria-pressed') === 'true')).toHaveLength(6);
    expect(sets[6]!.disabled).toBe(true);
    expect(container.textContent).toContain('Your team (6 of 6)');
    await act(async () => sets[0]!.click());
    expect(container.textContent).toContain('Your team (5 of 6)');
    expect(button('Choose your lead')?.disabled).toBe(false);
    await act(async () => button('Choose your lead')!.click());
    expect(container.textContent).toContain('Your practice six');
    expect(button('Back to the team builder')).toBeTruthy();
  });

  it("offers fight today's trainer as practice only (X06)", async () => {
    await render();
    const vsToday = [...container.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes("Fight today's trainer"),
    );
    expect(vsToday).toBeTruthy();
    const sets = [...container.querySelectorAll<HTMLButtonElement>('.summit-sandbox__set')];
    await act(async () => {
      for (const set of sets.slice(0, 6)) set.click();
    });
    await act(async () => vsToday!.click());
    // Practice path: lead screen, practice hint, or a non-ranked failure (ruleset / no live day).
    const text = container.textContent ?? '';
    expect(text).toMatch(/practice|Cannot fight today|No live Summit challenge/i);
    expect(text).not.toMatch(/official attempt|daily streak/i);
  });

  it('exports and re-imports a team from a non-Gen-3 pool, retaining picks after an invalid paste', async () => {
    await render();
    const pool = container.querySelector<HTMLSelectElement>('select')!;
    const selected = [...pool.options].find((option) => option.value.startsWith('gen9-paldea@'))!;
    await act(async () => {
      pool.value = selected.value;
      pool.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(button('Build a custom set')).toBeUndefined();
    const sets = [...container.querySelectorAll<HTMLButtonElement>('.summit-sandbox__set')];
    await act(async () => sets[0]!.click());
    // Resolve both lazy modules inside act so the assertions cover settled UI, not timers.
    await act(async () => {
      await import('./sandbox-paste.js');
      const { loadRulesetLegality } = await import('@encore/game-summit/sandbox-paste');
      await loadRulesetLegality('gen9');
      button('Import or export Showdown paste')!.click();
    });
    expect(button('Export team')).toBeTruthy();
    await act(async () => button('Export team')!.click());
    const paste = container.querySelector<HTMLTextAreaElement>('textarea')!;
    expect(paste.value).toContain('Ability:');
    const exported = paste.value;
    const change = async (value: string) =>
      act(async () => {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
          paste,
          value,
        );
        paste.dispatchEvent(new Event('input', { bubbles: true }));
      });
    await change('Pikachu\n- definitely not a move');
    await act(async () => button('Import team')!.click());
    await vi.waitFor(() =>
      expect(container.querySelector('[role="alert"]')?.textContent).toContain('cannot learn'),
    );
    expect(sets[0]!.getAttribute('aria-pressed')).toBe('true');
    await change(exported);
    await act(async () => button('Import team')!.click());
    await vi.waitFor(() => expect(container.textContent).toContain('Imported 1 set.'));
    expect(container.querySelectorAll('.summit-sandbox__set[aria-pressed="true"]')).toHaveLength(1);
    expect(
      container.querySelector('.summit-sandbox__set[aria-pressed="true"]')?.textContent,
    ).toContain('Custom');
    expect(button('Choose your lead')?.disabled).toBe(false);
    await act(async () => button('Choose your lead')!.click());
    expect(container.textContent).toContain('Your practice six');
  });
});
