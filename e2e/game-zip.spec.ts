import { test, expect } from '@playwright/test';

test.describe('Zip game shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/zip');
    await expect(page.getByRole('grid', { name: 'Zip puzzle board' })).toBeVisible({
      timeout: 60_000,
    });
  });

  test('requests session and renders board', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Zip' })).toBeVisible();
    await expect(page.getByLabel('Timer')).toBeVisible();
  });

  test('hint advances path by one cell', async ({ page }) => {
    const status = page.locator('[aria-live="polite"]');
    const before = await status.textContent();
    await page.getByRole('button', { name: 'Hint' }).click();
    const after = await status.textContent();
    expect(after).not.toBe(before);
    expect(after).toMatch(/Path length 2/);
  });

  test('refresh restores from IndexedDB', async ({ page }) => {
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.locator('[aria-live="polite"]')).toMatch(/Path length 2/);
    await page.reload();
    await expect(page.getByRole('grid', { name: 'Zip puzzle board' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator('[aria-live="polite"]')).toMatch(/Path length 2/);
  });
});
