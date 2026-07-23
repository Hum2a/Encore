import { test, expect } from '@playwright/test';

test.describe('Auth UI', () => {
  test('sign-in page offers password and magic link', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Password' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Magic link' })).toBeVisible();
    await expect(page.getByRole('link', { name: /create an account/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /forgot password/i })).toBeVisible();

    await page.getByRole('tab', { name: 'Magic link' }).click();
    await expect(page.getByRole('button', { name: /email me a link/i })).toBeVisible();
  });

  test('forgot-password page renders', async ({ page }) => {
    await page.goto('/auth/forgot');
    await expect(page.getByRole('heading', { name: 'Forgot password', level: 1 })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });
});
