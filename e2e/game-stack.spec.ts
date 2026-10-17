import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const url = '/stack/practice?token=stack-cat-v1-medium-0000&difficulty=medium';
async function offlinePlatform(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes('/analytics/')) return route.fulfill({ status: 204 });
    if (path.endsWith('/auth/me'))
      return route.fulfill({
        json: { accountsEnabled: false, user: null, isBetaTester: false, betaFlags: [] },
      });
    if (path.endsWith('/session'))
      return route.fulfill({
        json: { sessionId: '00000000-0000-4000-8000-000000000001', accountsEnabled: false },
      });
    if (path.includes('/billing/'))
      return route.fulfill({ json: { billingEnabled: false, entitled: false, plan: 'free' } });
    if (path.endsWith('/plays') && route.request().method() === 'POST')
      return route.fulfill({ json: { play: { id: '00000000-0000-4000-8000-000000000002' } } });
    if (path.includes('/stats/'))
      return route.fulfill({
        json: {
          gameId: 'stack',
          plays: 0,
          wins: 0,
          currentStreak: 0,
          longestStreak: 0,
          winRate: 0,
          bestTimeMs: null,
        },
      });
    return route.fulfill({ status: 404, json: { error: 'Not found' } });
  });
  await page.route('**/api/auth/get-session', (route) =>
    route.fulfill({ json: { session: null, user: null } }),
  );
}
test.describe('Stack', () => {
  test.setTimeout(90_000);
  test.beforeEach(async ({ page }) => offlinePlatform(page));
  test('keyboard and touch selection, deepest branch, reload and exact win', async ({ page }) => {
    await page.goto(url);
    const input = page.getByRole('combobox', { name: 'Your guess' });
    await expect(input).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.stack-map')).not.toContainText('Next.js');
    await input.fill('React');
    await input.press('ArrowDown');
    await input.press('Enter');
    await expect(page.locator('.stack-history')).toContainText('Shared: React');
    await input.fill('React');
    await input.press('Enter');
    await expect(page.locator('.stack-board__feedback')).toContainText('already been guessed');
    await input.fill('Gatsby');
    await page.getByRole('option', { name: /Gatsby/ }).click();
    await expect(page.locator('.stack-history')).toContainText('Shared: React frameworks');
    await expect(page.locator('.stack-map')).not.toContainText('Next.js');
    await page.reload();
    await expect(page.locator('.stack-history')).toContainText('Gatsby');
    await input.fill('Next.js');
    await input.press('Enter');
    await expect(page.locator('.stack-board__feedback')).toContainText('Found it: Next.js');
    await expect(page.locator('input[role="combobox"]')).toBeDisabled();
  });
  test('daily, archive, reference tree, settings and catalogue are reachable', async ({ page }) => {
    for (const path of ['/stack', '/stack/d/2026-10-16', url]) {
      await page.goto(path);
      await expect(page.getByRole('combobox', { name: 'Your guess' })).toBeVisible({
        timeout: 60_000,
      });
    }
    await page.getByText('Explore the reference tree (286 technologies)', { exact: true }).click();
    await page.getByRole('textbox', { name: 'Search all technologies' }).fill('Golang');
    await expect(page.locator('.stack-reference__results')).toContainText('Go');
    await page.goto('/stack/settings');
    await expect(page.getByRole('heading', { name: 'Stack settings' })).toBeVisible();
    await page.goto('/stack/practice');
    await expect(page.getByText('Unknown game', { exact: false })).toHaveCount(0);
  });
  test('Kinship-style panes, technology notes, tree navigation and table view', async ({
    page,
  }) => {
    await page.goto(url);
    const input = page.getByRole('combobox', { name: 'Your guess' });
    await expect(input).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.kinship-budget strong')).toHaveText('20');
    await expect(page.getByRole('group', { name: 'Filter by technology type' })).toBeVisible();
    await input.fill('React');
    await input.press('Enter');
    await expect(page.locator('.kinship-budget strong')).toHaveText('19');
    const panes = page.getByRole('group', { name: 'Board panes', exact: true });
    if (await panes.isVisible())
      await panes.getByRole('button', { name: 'Tree', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Revealed software tree' })).toBeVisible();
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await page.getByRole('button', { name: 'Fit', exact: true }).click();
    await page.locator('[data-tree-node="react"]').click();
    await expect(page.getByRole('region', { name: 'Technology notes' })).toContainText(
      'Official reference for React',
    );
    await page.getByRole('button', { name: 'Close notes' }).click();
    if (await panes.isVisible())
      await panes.getByRole('button', { name: 'Tree', exact: true }).click();
    await page
      .getByRole('group', { name: 'Feedback view' })
      .getByRole('button', { name: 'Table', exact: true })
      .click();
    await expect(page.getByRole('table')).toContainText('React');
    expect((await new AxeBuilder({ page }).include('.stack-board').analyze()).violations).toEqual(
      [],
    );
  });
  test('accessible board, mobile width, give-up and spoiler-free reference', async ({
    page,
  }, testInfo) => {
    await page.goto(url);
    await expect(page.getByRole('combobox', { name: 'Your guess' })).toBeVisible({
      timeout: 60_000,
    });
    await page.getByRole('combobox').fill('Python');
    await expect(page.getByRole('option', { name: /Python/ })).toBeVisible();
    const results = await new AxeBuilder({ page }).include('.stack-board').analyze();
    expect(results.violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole('combobox').press('Escape');
    await page.screenshot({ path: testInfo.outputPath('stack-board.png'), fullPage: true });
    await page.getByRole('button', { name: 'Give up', exact: true }).click();
    await page.getByRole('button', { name: 'Keep playing' }).click();
    await expect(page.getByRole('combobox')).toBeEnabled();
    await page.getByRole('button', { name: 'Give up', exact: true }).click();
    await page.getByRole('button', { name: 'Reveal answer', exact: true }).click();
    await expect(page.locator('.stack-board__feedback')).toContainText('The answer was Next.js');
  });
});
