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
    await expect(page.getByRole('heading', { name: 'Reset password', level: 1 })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });

  test('sign-up requires confirm password', async ({ page }) => {
    await page.goto('/auth/sign-up');
    await expect(page.getByRole('heading', { name: 'Create account', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(page.getByLabel(/confirm password/i)).toBeVisible();
  });

  test('account page redirects unsigned users to auth', async ({ page }) => {
    await page.goto('/account');
    await expect(page).toHaveURL(/\/auth/);
  });
});
