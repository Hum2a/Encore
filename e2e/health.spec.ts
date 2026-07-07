import { test, expect } from '@playwright/test';

test.describe('Encore', () => {
  test('redirects home to stub daily game', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/stub$/, { timeout: 15_000 });
    await expect(page.getByRole('grid', { name: 'Stub puzzle board' })).toBeVisible({
      timeout: 30_000,
    });
  });
});
