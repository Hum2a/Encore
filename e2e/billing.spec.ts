import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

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

async function billingFixtures(page: Page, confirmed = false) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const headers = {
      'access-control-allow-origin': route.request().headers().origin ?? '*',
      'access-control-allow-credentials': 'true',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          ...headers,
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'Content-Type',
        },
      });
    if (path.includes('/analytics/')) return route.fulfill({ status: 204, headers });
    if (path.endsWith('/session'))
      return route.fulfill({
        headers,
        json: { sessionId: '00000000-0000-4000-8000-000000000001', accountsEnabled: true },
      });
    if (path.endsWith('/auth/me'))
      return route.fulfill({
        headers,
        json: {
          accountsEnabled: true,
          user: {
            id: '00000000-0000-4000-8000-000000000002',
            name: 'Player',
            email: 'player@example.com',
            emailVerified: true,
            role: 'user',
          },
        },
      });
    if (path.endsWith('/billing/offer'))
      return route.fulfill({
        headers,
        json: {
          billingEnabled: true,
          trialDays: 7,
          monthly: { amount: 249, currency: 'gbp', interval: 'month', intervalCount: 1 },
        },
      });
    if (path.endsWith('/billing/checkout/confirm'))
      return route.fulfill({
        headers,
        json: confirmed
          ? {
              ...free,
              plan: 'premium',
              entitled: true,
              source: 'stripe',
              status: 'active',
              canManageBilling: true,
              trialEligible: false,
              cancelAtPeriodEnd: true,
              renewsAt: '2026-11-17T00:00:00Z',
            }
          : free,
      });
    if (path.endsWith('/billing/entitlement')) return route.fulfill({ headers, json: free });
    return route.fulfill({ status: 404, headers, json: { error: 'Not found' } });
  });
  await page.route('**/api/auth/get-session', (route) =>
    route.fulfill({ json: { session: null, user: null } }),
  );
}

test.describe('Premium billing', () => {
  test('shows Stripe pricing, current benefits and accessible plan comparison', async ({
    page,
  }) => {
    await billingFixtures(page);
    await page.goto('/premium');
    await expect(page.getByRole('button', { name: 'Start 7-day free trial' })).toBeEnabled({
      timeout: 60000,
    });
    await expect(page.getByRole('heading', { name: 'A little more Encore.' })).toBeVisible();
    await expect(
      page.getByText('Summit free battles with your choice of teams and trainers'),
    ).toBeVisible();
    await expect(page.getByText('£2.49', { exact: false }).first()).toBeVisible();
    expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
  test('does not grant Premium from a success URL alone', async ({ page }) => {
    await billingFixtures(page);
    await page.goto('/premium?checkout=success&session_id=cs_test_unconfirmed');
    await expect(
      page.getByText('Checking your subscription with Stripe.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByText('Premium is ready.', { exact: false })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Confirming Premium…' })).toBeDisabled();
  });
  test('confirms an owned subscription and shows cancellation timing', async ({ page }) => {
    await billingFixtures(page, true);
    await page.goto('/premium?checkout=success&session_id=cs_test_confirmed');
    await expect(page.getByText('Premium is ready.', { exact: false })).toBeVisible({
      timeout: 60000,
    });
    await expect(
      page.getByText('Your subscription will not renew.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Manage subscription' })).toBeEnabled();
  });
});
