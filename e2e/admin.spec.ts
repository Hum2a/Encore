import { test, expect } from '@playwright/test';

test.describe('Admin UI gate', () => {
  test('admin shell denies unauthenticated visitors', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });
});
