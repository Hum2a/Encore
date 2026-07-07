import { test, expect } from '@playwright/test';

test.describe('Daily streak', () => {
  test.skip(!process.env.DATABASE_URL, 'requires DATABASE_URL for persistence');

  test('completing daily increments streak badge', async ({ page }) => {
    await page.goto('/stub');
    await expect(page.getByRole('grid', { name: 'Stub puzzle board' })).toBeVisible({
      timeout: 30_000,
    });

    const answer = page.locator('[data-answer="true"]');
    await answer.click();
    await expect(page.getByText('Solved!')).toBeVisible({ timeout: 10_000 });

    await expect(page.getByLabel(/Current streak 1 day/)).toBeVisible({ timeout: 10_000 });
  });
});
