import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const sessionId = '00000000-0000-4000-8000-000000000011';
const playId = '00000000-0000-4000-8000-000000000012';
const url = '/atlas/practice?token=atlas-cat-v1-medium-0000&difficulty=medium';

async function offlinePlatform(page: Page) {
  await page.route('**/api/auth/get-session', (route) =>
    route.fulfill({ json: { session: null, user: null } }),
  );
  await page.route('**/v1/analytics/ingest', (route) => route.fulfill({ status: 204 }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/v1/billing/entitlement', (route) =>
    route.fulfill({
      json: { billingEnabled: false, entitled: false, plan: 'free', status: 'none' },
    }),
  );
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: { accountsEnabled: false, user: null, isBetaTester: false, betaFlags: [] },
    }),
  );
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: { sessionId, accountsEnabled: false, createdAt: '2026-10-15T00:00:00.000Z' },
    }),
  );
  await page.route('**/v1/stats/**', (route) =>
    route.fulfill({
      json: {
        gameId: 'atlas',
        plays: 0,
        wins: 0,
        winRate: 0,
        bestTimeMs: null,
        currentStreak: 0,
        maxStreak: 0,
      },
    }),
  );
  await page.route('**/v1/plays', (route) => {
    const body = route.request().postDataJSON();
    return route.fulfill({
      json: {
        play: {
          id: playId,
          sessionId,
          gameId: 'atlas',
          mode: 'practice',
          difficulty: 'medium',
          status: body.status ?? 'started',
          seed: 'atlas:practice:atlas-cat-v1-medium-0000',
          elapsedMs: body.elapsedMs ?? null,
          createdAt: '2026-10-15T00:00:00.000Z',
          completedAt: body.status ? '2026-10-15T00:01:00.000Z' : null,
        },
      },
    });
  });
}

async function openBoard(page: Page) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('combobox', { name: 'Country' })).toBeVisible({
    timeout: 60_000,
  });
}

async function submit(page: Page, name: string) {
  await page.getByRole('combobox', { name: 'Country' }).fill(name);
  await page.getByRole('combobox', { name: 'Country' }).press('Enter');
}

test.describe('Atlas', () => {
  test.setTimeout(90_000);
  test.beforeEach(async ({ page }) => {
    await offlinePlatform(page);
  });

  test('public daily, archive and home access', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: /Geography/i }).click();
    await expect(page.getByRole('heading', { name: 'Geography', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Atlas', exact: true })).toBeVisible();
    await page.goto('/atlas', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('combobox', { name: 'Country' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText('This game is in closed beta.')).toHaveCount(0);
    await page.goto('/atlas/d/2026-10-14', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('combobox', { name: 'Country' })).toBeVisible({
      timeout: 60_000,
    });
  });

  test('search, distance list, win and reload', async ({ page }) => {
    await openBoard(page);
    await expect(page.locator('.atlas-globe, .atlas-globe--loading')).toBeVisible({
      timeout: 60_000,
    });
    await submit(page, 'Brazil');
    await expect(page.locator('.atlas-history__list')).toContainText('Brazil');
    await expect(page.locator('.atlas-history__list')).toContainText('km');
    await submit(page, 'Brazil');
    await expect(page.locator('.atlas-message')).toContainText(/already|Unknown/i);
    await submit(page, 'Andorra');
    await expect(page.getByText('Found')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Andorra')).toBeVisible();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Andorra')).toBeVisible({ timeout: 60_000 });
  });

  test('give-up reveals the answer', async ({ page }) => {
    await openBoard(page);
    await page.getByRole('button', { name: 'Give up' }).click();
    await page.getByRole('button', { name: 'Confirm give up' }).click();
    await expect(page.getByText('Gave up')).toBeVisible();
    await expect(page.getByText('Andorra')).toBeVisible();
  });

  test('accessibility smoke', async ({ page }) => {
    await openBoard(page);
    const results = await new AxeBuilder({ page }).exclude('.atlas-globe').analyze();
    expect(results.violations.filter((v) => v.impact === 'critical')).toEqual([]);
  });
});
