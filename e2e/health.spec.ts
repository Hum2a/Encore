import { test, expect } from '@playwright/test';

test.describe('Encore shell', () => {
  test('renders title and API health', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Encore' })).toBeVisible();
    await expect(page.getByText('API healthy')).toBeVisible({ timeout: 30_000 });
  });
});
