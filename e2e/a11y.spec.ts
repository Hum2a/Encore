import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Accessibility', () => {
  test('stub game page passes axe', async ({ page }) => {
    await page.goto('/stub');
    await expect(page.getByRole('grid', { name: 'Stub puzzle board' })).toBeVisible({
      timeout: 30_000,
    });

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test('keyboard can focus board cells', async ({ page }) => {
    await page.goto('/stub');
    await expect(page.getByRole('grid', { name: 'Stub puzzle board' })).toBeVisible({
      timeout: 30_000,
    });
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    await expect(focused).toBeVisible();
  });
});
