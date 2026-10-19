import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const url = '/parlance/practice?token=parlance-cat-v1-easy-0000&difficulty=easy';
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
          gameId: 'parlance',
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

test.describe('Parlance', () => {
  test.setTimeout(90_000);
  test.beforeEach(async ({ page }) => offlinePlatform(page));
  test('family branches, native names, duplicate guards, restoration and exact win', async ({
    page,
  }) => {
    await page.goto(url);
    const input = page.getByRole('combobox', { name: 'Your guess' });
    await expect(input).toBeVisible({ timeout: 60_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    await expect(page.locator('.parlance-map')).not.toContainText('English');
    await input.fill('日本語');
    await input.press('Enter');
    await expect(page.locator('.parlance-history')).toContainText('No shared family');
    await input.fill('Français');
    await input.press('Enter');
    await expect(page.locator('.parlance-history')).toContainText('Indo-European');
    await input.fill('fra');
    await input.press('Enter');
    await expect(page.locator('.parlance-board__feedback')).toContainText('already been guessed');
    await input.fill('Deutsch');
    await page.getByRole('option', { name: /German/ }).click();
    await expect(page.locator('.parlance-history')).toContainText('Germanic');
    await expect(page.locator('.parlance-map')).not.toContainText('English');
    await page.reload();
    await expect(page.locator('.parlance-history')).toContainText('German');
    await input.fill('eng');
    await input.press('Enter');
    await expect(page.locator('.parlance-board__feedback')).toContainText('Found it: English');
    await expect(page.locator('input[role="combobox"]')).toBeDisabled();
  });
  test('tree controls, notes, reference aliases and accessible mobile layout', async ({
    page,
  }, info) => {
    await page.goto(url);
    const input = page.getByRole('combobox', { name: 'Your guess' });
    await expect(input).toBeVisible({ timeout: 60_000 });
    await input.fill('French');
    await input.press('Enter');
    const panes = page.getByRole('group', { name: 'Board panes', exact: true });
    if (await panes.isVisible())
      await panes.getByRole('button', { name: 'Tree', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Revealed language tree' })).toBeVisible();
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await page.getByRole('button', { name: 'Fit', exact: true }).click();
    await page.locator('[data-tree-node="stan1290"]').click();
    await expect(page.getByRole('region', { name: 'Language notes' })).toContainText(
      'Glottolog reference for French',
    );
    await page.getByRole('button', { name: 'Close notes' }).click();
    if (await panes.isVisible())
      await panes.getByRole('button', { name: 'Tree', exact: true }).click();
    await page
      .getByRole('group', { name: 'Feedback view' })
      .getByRole('button', { name: 'Table', exact: true })
      .click();
    await expect(page.getByRole('table')).toContainText('Indo-European');
    await page.getByText('Explore the reference tree (238 languages)', { exact: true }).click();
    await page.getByRole('textbox', { name: 'Search all languages' }).fill('Euskara');
    await expect(page.locator('.parlance-reference__results')).toContainText('Basque');
    expect(
      (await new AxeBuilder({ page }).include('.parlance-board').analyze()).violations,
    ).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    await page.screenshot({ path: info.outputPath('parlance.png'), fullPage: true });
  });
  test('daily, archive, settings, catalogue and confirmed give-up', async ({ page }) => {
    for (const path of ['/parlance', '/parlance/d/2026-10-17', url]) {
      await page.goto(path);
      await expect(page.getByRole('combobox', { name: 'Your guess' })).toBeVisible({
        timeout: 60_000,
      });
    }
    await page.getByRole('button', { name: 'Give up', exact: true }).click();
    await page.getByRole('button', { name: 'Keep playing' }).click();
    await expect(page.getByRole('combobox', { name: 'Your guess' })).toBeEnabled();
    await page.getByRole('button', { name: 'Give up', exact: true }).click();
    await page.getByRole('button', { name: 'Reveal answer', exact: true }).click();
    await expect(page.locator('.parlance-board__feedback')).toContainText('The answer was English');
    await page.goto('/parlance/settings');
    await expect(page.getByRole('heading', { name: 'Parlance settings' })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Larger targets' })).toBeEnabled();
    await page.goto('/parlance/practice');
    await expect(page.getByRole('combobox', { name: 'Your guess' })).toBeVisible();
    await page.goto('/parlance/catalogue');
    await expect(page.locator('a[href*="token=parlance-cat-v1-"]').first()).toBeVisible();
  });
});
