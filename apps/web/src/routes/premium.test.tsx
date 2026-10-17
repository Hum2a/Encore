import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PremiumPage } from './premium.js';
const mocks = vi.hoisted(() => ({
  offer: vi.fn(),
  entitlement: vi.fn(),
  confirm: vi.fn(),
  auth: vi.fn(),
}));
vi.mock('../lib/billing-api.js', () => ({
  fetchBillingOffer: mocks.offer,
  fetchEntitlement: mocks.entitlement,
  confirmPremiumCheckout: mocks.confirm,
  startPremiumCheckout: vi.fn(),
  openBillingPortal: vi.fn(),
}));
vi.mock('../lib/auth.js', () => ({ getAuthUser: mocks.auth }));
vi.mock('../lib/analytics.js', () => ({ track: vi.fn() }));
let root: Root;
let container: HTMLDivElement;
const free = {
  billingEnabled: true,
  plan: 'free',
  status: 'none',
  entitled: false,
  source: 'none',
  trialEndsAt: null,
  renewsAt: null,
  cancelAtPeriodEnd: false,
  trialEligible: true,
  canManageBilling: false,
};
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.resetAllMocks();
  mocks.offer.mockResolvedValue({
    billingEnabled: true,
    trialDays: 7,
    monthly: { amount: 249, currency: 'gbp', interval: 'month', intervalCount: 1 },
  });
  mocks.entitlement.mockResolvedValue(free);
  mocks.auth.mockResolvedValue({ id: 'user-1' });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
});
async function render(url = '/premium') {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <PremiumPage />
      </MemoryRouter>,
    ),
  );
}
it('uses Stripe pricing and advertises the modern free and Premium modes', async () => {
  await render();
  expect(container.textContent).toContain('£2.49');
  expect(container.textContent).not.toContain('£1.99');
  expect(container.textContent).toContain('Summit free battles');
  expect(container.textContent).toContain('Replay previous days');
});
it('does not declare a trial active just because the URL says success', async () => {
  vi.useFakeTimers();
  mocks.confirm.mockResolvedValue(free);
  await render('/premium?checkout=success&session_id=cs_test_own');
  expect(container.textContent).not.toContain('Premium is ready');
  expect(container.textContent).toContain('Checking your subscription');
  await act(async () => {
    await vi.advanceTimersByTimeAsync(12000);
  });
  expect(container.textContent).toContain('Premium is not confirmed yet');
  expect(container.textContent).not.toContain('your trial is active');
});
it('confirms a completed checkout from the server response', async () => {
  mocks.confirm.mockResolvedValue({
    ...free,
    entitled: true,
    status: 'trialing',
    source: 'stripe',
    canManageBilling: true,
  });
  await render('/premium?checkout=success&session_id=cs_test_own');
  expect(container.textContent).toContain('Premium is ready');
  expect(container.textContent).toContain('Manage subscription');
});
it('shows a gifted membership without offering a broken Stripe portal', async () => {
  mocks.entitlement.mockResolvedValue({
    ...free,
    entitled: true,
    status: 'active',
    source: 'comp',
  });
  await render();
  expect(container.textContent).toContain('Complimentary Premium');
  expect(
    [...container.querySelectorAll('button')].some(
      (button) => button.textContent === 'Manage subscription',
    ),
  ).toBe(false);
});
it('does not offer another free trial to a returning subscriber', async () => {
  mocks.entitlement.mockResolvedValue({
    ...free,
    trialEligible: false,
    status: 'canceled',
    canManageBilling: true,
  });
  await render();
  expect(container.textContent).toContain('Subscribe to Premium');
  expect(container.querySelector('button')?.textContent).not.toContain('Start 7-day');
});
it('shows retry without an enabled checkout when pricing cannot load', async () => {
  mocks.offer.mockRejectedValue(new Error('Pricing unavailable'));
  await render();
  expect(container.textContent).toContain('Pricing unavailable');
  expect(
    [...container.querySelectorAll('button')].find((button) =>
      button.classList.contains('premium-page__cta'),
    )?.disabled,
  ).toBe(true);
});
