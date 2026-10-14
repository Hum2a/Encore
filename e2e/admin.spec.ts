import { test, expect } from '@playwright/test';

test.describe('Admin UI gate', () => {
  test('admin shell denies unauthenticated visitors', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });
});

test.describe('Admin Summit', () => {
  const day = (date: string, editable: boolean) => ({
    date,
    challengeId: 'summit',
    contentVersion: 1,
    encoded: 'S1|x',
    balanceScore: 100,
    balancePassed: true,
    failedChecks: [],
    winRate: 0.52,
    trainer: 'Red',
    lead: 'Gengar',
    team: ['Gengar', 'Snorlax'],
    attempt: 1,
    pinned: true,
    editable,
    override: null,
  });

  test('previews the next days, overrides a future day and moderates', async ({ page }) => {
    const puts: unknown[] = [];
    const hides: string[] = [];
    await page.addInitScript(() => localStorage.setItem('encore_analytics_notice_dismissed', '1'));
    await page.route('**/v1/auth/me', (route) =>
      route.fulfill({
        json: {
          accountsEnabled: true,
          user: { id: 'staff', email: 'staff@example.com', name: 'Staff', role: 'admin' },
        },
      }),
    );
    await page.route('**/v1/admin/summit/calendar?*', (route) =>
      route.fulfill({
        json: {
          ok: true,
          gameId: 'summit',
          from: '2026-11-10',
          to: '2026-11-11',
          today: '2026-11-10',
          days: [day('2026-11-10', false), day('2026-11-11', true)],
        },
      }),
    );
    await page.route('**/v1/admin/summit/daily', async (route) => {
      puts.push(route.request().postDataJSON());
      await route.fulfill({ json: { ok: true, encoded: 'S1|y' } });
    });
    await page.route('**/v1/admin/summit/leaderboard?*', (route) =>
      route.fulfill({
        json: {
          ok: true,
          entries: [
            {
              userId: 'u1',
              displayName: 'Ash',
              score: 736,
              turns: 19,
              outcome: 'won',
              hidden: false,
              playId: 'p1',
            },
          ],
        },
      }),
    );
    await page.route('**/v1/admin/leaderboard/battle/**', async (route) => {
      hides.push(route.request().url());
      await route.fulfill({ json: { ok: true, hidden: true } });
    });

    await page.goto('/admin/summit');
    const rows = page.locator('.admin-summit__table tbody tr');
    await expect(rows).toHaveCount(2, { timeout: 15_000 });
    await expect(rows.first()).toContainText('52%');
    await expect(rows.first().getByRole('button')).toHaveCount(0);

    await rows.nth(1).getByRole('button', { name: 'Override' }).click();
    const dialog = page.getByRole('dialog', { name: 'Override Summit 2026-11-11' });
    await dialog.getByLabel('Candidate (0-31)').fill('4');
    await dialog.getByRole('button', { name: 'Save override' }).click();
    await expect
      .poll(() => puts)
      .toEqual([{ gameId: 'summit', date: '2026-11-11', attempt: 4, note: null }]);

    await page.getByRole('button', { name: 'Load entries' }).click();
    await page.getByRole('button', { name: 'Hide' }).click();
    await expect.poll(() => hides.length).toBe(1);
  });
});
