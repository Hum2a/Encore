import { test, expect } from '@playwright/test';

test.describe('Stub game shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/stub');
    await expect(page.getByRole('grid', { name: 'Stub puzzle board' })).toBeVisible({
      timeout: 30_000,
    });
  });

  test('requests session and renders board', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'stub' })).toBeVisible();
    await expect(page.getByLabel('Timer')).toBeVisible();
  });

  test('tap-to-extend solves via answer cell', async ({ page }, testInfo) => {
    const answer = page.locator('[data-answer="true"]');
    await expect(answer).toBeVisible();
    if (testInfo.project.use.isMobile) {
      await answer.tap();
    } else {
      await answer.click();
    }
    await expect(page.getByText('Solved!')).toBeVisible({ timeout: 10_000 });
  });

  test('drag trace solves without scroll', async ({ page }) => {
    const answer = page.locator('[data-answer="true"]');
    const box = await answer.boundingBox();
    expect(box).toBeTruthy();
    const scrollBefore = await page.evaluate(() => window.scrollY);

    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.up();

    await expect(page.getByText('Solved!')).toBeVisible({ timeout: 10_000 });
    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBe(scrollBefore);
  });

  test('bottom bar controls are reachable on mobile', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.use.isMobile, 'mobile viewport only');
    const hint = page.getByRole('button', { name: 'Hint' });
    await hint.scrollIntoViewIfNeeded();
    await expect(hint).toBeVisible();
    const box = await hint.boundingBox();
    expect(box).toBeTruthy();
    const viewport = page.viewportSize();
    expect(viewport).toBeTruthy();
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height + 2);
  });

  test('refresh restores from IndexedDB', async ({ page }, testInfo) => {
    const answer = page.locator('[data-answer="true"]');
    if (testInfo.project.use.isMobile) await answer.tap();
    else await answer.click();
    await expect(page.getByText('Solved!')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('grid', { name: 'Stub puzzle board' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText('Solved!')).toBeVisible();
  });
});
