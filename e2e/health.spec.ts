import { test, expect } from '@playwright/test';

test.describe('Encore', () => {
  test('homepage shows the brand and the category tabs with their games', async ({
    page,
  }, testInfo) => {
    await page.route('**/v1/auth/me', (route) =>
      route.fulfill({
        json: { accountsEnabled: false, isBetaTester: true, betaFlags: ['catalog.summit'] },
      }),
    );
    await page.addInitScript(() => {
      localStorage.setItem('encore_analytics_notice_dismissed', '1');
      // Start on the first tab, once per test (the reload below keeps the choice).
      if (!sessionStorage.getItem('e2e-seeded')) {
        localStorage.removeItem('encore:home-tab');
        sessionStorage.setItem('e2e-seeded', '1');
      }
    });
    await page.goto('/', { timeout: 90_000 });
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Encore', level: 1 })).toBeVisible();
    await expect(page.getByText('Infinite practice. Replay any day.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Select game' })).toBeVisible();

    const tabs = page.getByRole('tablist', { name: 'Game categories' });
    await expect(tabs.getByRole('tab')).toHaveText(['LinkedIn', 'Wordle', 'Metazooa', 'Pokémon']);
    await expect(tabs.getByRole('tab', { name: 'LinkedIn' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const panel = page.getByRole('tabpanel');
    await expect(panel.getByRole('heading', { name: 'Stitch' })).toBeVisible();
    await expect(panel.getByRole('heading', { name: 'Quilt' })).toBeVisible();
    await expect(panel.getByRole('heading', { name: 'Weave' })).toBeVisible();
    await expect(panel.getByRole('link', { name: /^Today,/ }).first()).toHaveAttribute(
      'href',
      '/stitch',
    );
    await expect(page.getByRole('heading', { name: 'Stub' })).toHaveCount(0);

    // Arrow keys move between tabs; the choice is remembered.
    await tabs.getByRole('tab', { name: 'LinkedIn' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.getByRole('tab', { name: 'Wordle' })).toBeFocused();
    await expect(panel.getByRole('heading', { name: 'Letter guess' })).toBeVisible();

    await tabs.getByRole('tab', { name: 'Pokémon' }).click();
    await expect(panel.getByRole('heading', { name: "Red's Classic" })).toBeVisible();
    await expect(panel.locator('.home-battle-card')).toHaveCount(11);
    await expect(panel.locator('.home-battle-card').first()).toContainText('On today');
    await page.waitForTimeout(500);
    await panel.screenshot({ path: testInfo.outputPath('pokemon-tab.png') });
    await page.reload();
    await expect(page.getByRole('tablist').getByRole('tab', { name: 'Pokémon' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await expect(page.getByRole('link', { name: 'Privacy' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Terms' })).toBeVisible();
    await expect(page.getByRole('link', { name: "What's New" })).toBeVisible();
  });
});
