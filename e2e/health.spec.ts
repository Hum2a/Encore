import { test, expect } from '@playwright/test';

test.describe('Encore', () => {
  test('homepage shows brand and Zip game select', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Encore', level: 1 })).toBeVisible();
    await expect(page.getByText('Infinite practice. Replay any day.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Select game' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Zip' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Play Zip today' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Today' }).first()).toHaveAttribute('href', '/zip');
    await expect(page.getByRole('heading', { name: 'Patches' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Wend' })).toBeVisible();
    await expect(page.getByText('Coming soon')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Stub' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Privacy' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Terms' })).toBeVisible();
    await expect(page.getByRole('link', { name: "What's New" })).toBeVisible();
  });
});
