import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const sessionId = '00000000-0000-4000-8000-000000000011';
const playId = '00000000-0000-4000-8000-000000000012';
const url = '/grove/practice?token=grove-cat-v1-easy-0000&difficulty=easy';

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
      json: { sessionId, accountsEnabled: false, createdAt: '2026-10-17T00:00:00.000Z' },
    }),
  );
  await page.route('**/v1/stats/**', (route) =>
    route.fulfill({
      json: {
        gameId: 'grove',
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
          gameId: 'grove',
          mode: 'practice',
          difficulty: 'easy',
          status: body.status ?? 'started',
          seed: 'grove:practice:grove-cat-v1-easy-0000',
          elapsedMs: body.elapsedMs ?? null,
          createdAt: '2026-10-17T00:00:00.000Z',
          completedAt: body.status ? '2026-10-17T00:01:00.000Z' : null,
        },
      },
    });
  });
}

async function openBoard(page: Page) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('combobox', { name: 'Plant name' })).toBeVisible({
    timeout: 60_000,
  });
}

async function submit(page: Page, name: string) {
  await page.getByRole('combobox', { name: 'Plant name' }).fill(name);
  await page.getByRole('combobox', { name: 'Plant name' }).press('Enter');
}

test.describe('Grove', () => {
  test.setTimeout(90_000);
  test.beforeEach(async ({ page }) => {
    await offlinePlatform(page);
  });

  test('public daily, archive and home access', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Metaflora' }).click();
    await expect(page.getByRole('heading', { name: 'Plant guess', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Grove', exact: true })).toBeVisible();
    await page.goto('/grove', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('combobox', { name: 'Plant name' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText('This game is in closed beta.')).toHaveCount(0);
    await page.goto('/grove/d/2026-10-17', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('combobox', { name: 'Plant name' })).toBeVisible({
      timeout: 60_000,
    });
  });

  test('keyboard search, taxonomy feedback, duplicate rejection and a win', async ({ page }) => {
    await openBoard(page);
    await submit(page, 'Solanum tuberosum');
    await expect(page.locator('.grove-clue')).toContainText('same genus (Solanum)');
    await submit(page, 'Potato');
    await expect(page.locator('.grove-message')).toContainText('already guessed');
    await expect(page.locator('.grove-clue')).toContainText('19 guesses left');
    await page.getByRole('button', { name: 'Table', exact: true }).click();
    await expect(page.getByRole('row', { name: /Potato/ })).toBeVisible();
    await submit(page, 'unknown plant');
    await expect(page.locator('.grove-message')).toContainText('Choose a species');
    await submit(page, 'Tomato');
    await expect(page.getByRole('dialog', { name: 'Puzzle solved' })).toBeVisible();
    await expect(page.getByText('2/20', { exact: false })).toBeVisible();
  });

  test('hints persist and give up records a loss', async ({ page }) => {
    await openBoard(page);
    await page.getByRole('button', { name: 'Hint', exact: true }).click();
    await expect(page.locator('.grove-clue')).toContainText('Tracheophyta');
    await expect(page.locator('.grove-clue')).toContainText('1 hint');
    await submit(page, 'Sunflower');
    await page.getByRole('button', { name: 'Give up', exact: true }).click();
    const completed = page.waitForRequest(
      (request) =>
        request.url().endsWith('/v1/plays') && request.postDataJSON()?.action === 'complete',
    );
    await page.getByRole('button', { name: 'Reveal and finish', exact: true }).click();
    const body = (await completed).postDataJSON();
    expect(body.status).toBe('failed');
    expect(body.moves).toBe(1);
    expect(body.hintsUsed).toBe(1);
    await expect(page.getByRole('dialog', { name: 'Puzzle failed' })).toBeVisible();
    await expect(page.getByText('Answer: Tomato', { exact: false })).toBeVisible();
  });

  test('hides the answer on the tree during play', async ({ page }) => {
    await openBoard(page);
    await submit(page, 'Common liverwort');
    await expect(page.locator('.grove-tree')).not.toContainText('Solanaceae');
    await expect(page.locator('.grove-tree')).not.toContainText('Tomato');
    await expect(page.locator('.grove-tree')).toContainText('Mystery plant');
    const accessibility = await new AxeBuilder({ page })
      .include('.grove-board')
      .disableRules(['color-contrast'])
      .analyze();
    expect(accessibility.violations).toEqual([]);
  });
});
