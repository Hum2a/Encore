import { test, expect } from '@playwright/test';

test.describe('Zip game shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/zip');
    await expect(page.getByRole('grid', { name: 'Zip puzzle board' })).toBeVisible({
      timeout: 60_000,
    });
  });

  test('renders full grid with waypoint 1', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Zip', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Timer')).toBeVisible();
    const cells = page.locator('[data-cell]');
    await expect(cells).toHaveCount(25); // easy default = 5×5
    await expect(page.locator('[data-waypoint="1"]')).toBeVisible();
    const box = await page.getByRole('grid', { name: 'Zip puzzle board' }).boundingBox();
    expect(box).toBeTruthy();
    expect(box!.height).toBeGreaterThan(120);
  });

  test('hint advances path by one cell', async ({ page }) => {
    const status = page.locator('.sr-only[aria-live="polite"]');
    await expect(status).toContainText(/Path length 1/);
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(status).toContainText(/Path length 2/);
  });

  test('refresh restores from IndexedDB', async ({ page }) => {
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Path length 2/);
    await page.reload();
    await expect(page.getByRole('grid', { name: 'Zip puzzle board' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Path length 2/);
  });
});
