import { test, expect } from '@playwright/test';

test.describe('Visual regression', () => {
  test('stub board baseline', async ({ page }) => {
    await page.goto('/stub');
    await expect(page.getByRole('grid', { name: 'Stub puzzle board' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page).toHaveScreenshot('stub-daily.png', {
      maxDiffPixelRatio: 0.02,
      animations: 'disabled',
    });
  });
});
