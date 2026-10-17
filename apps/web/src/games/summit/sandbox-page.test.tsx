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
});
