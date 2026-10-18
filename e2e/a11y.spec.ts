import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const game of ['Stitch', 'Quilt', 'Weave']) {
  test.describe(`${game} accessibility`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(() => {
        localStorage.setItem('encore_analytics_notice_dismissed', '1');
      });
    });
    test('public game page passes axe', async ({ page }) => {
      await page.goto(`/${game.toLowerCase()}`);
      await expect(page.getByRole('grid', { name: `${game} puzzle board` })).toBeVisible({
        timeout: 30_000,
      });

      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });

    test('keyboard can focus board cells', async ({ page }) => {
      await page.goto(`/${game.toLowerCase()}`);
      await expect(page.getByRole('grid', { name: `${game} puzzle board` })).toBeVisible({
        timeout: 30_000,
      });
      await page.keyboard.press('Tab');
      const focused = page.locator(':focus');
      await expect(focused).toBeVisible();
    });
  });
}
