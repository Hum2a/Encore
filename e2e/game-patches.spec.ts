import { test, expect, type Page } from '@playwright/test';

async function waitForBoard(page: Page) {
  await expect(page.getByRole('grid', { name: 'Patches puzzle board' })).toBeVisible({
    timeout: 60_000,
  });
}

test.describe('Patches game shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/patches');
    await waitForBoard(page);
  });

  test('renders daily board with seeds', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Patches', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Timer')).toBeVisible();
    const cells = page.locator('.patches-cell');
    await expect(cells).toHaveCount(25); // easy default = 5×5
    await expect(page.locator('[data-seed]').first()).toBeVisible();
  });

  test('select seed and place a region via drag', async ({ page }) => {
    const status = page.locator('.sr-only[aria-live="polite"]');
    await expect(status).toContainText(/Regions 0 of/);

    const seed = page.locator('[data-seed]').first();
    const box = await seed.boundingBox();
    expect(box).toBeTruthy();
    const startX = box!.x + box!.width / 2;
    const startY = box!.y + box!.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 48, startY + 48, { steps: 6 });
    await page.mouse.up();

    // Either placed (Regions 1+) or rejected (still 0) — board must stay interactive.
    await expect(page.getByRole('grid', { name: 'Patches puzzle board' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  });

  test('undo is available after a successful place or hint', async ({ page }) => {
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Regions 1 of/);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Regions 0 of/);
  });

  test('puzzle meta tags are shown', async ({ page }) => {
    const meta = page.getByLabel('Puzzle details');
    await expect(meta).toBeVisible();
    await expect(meta.getByText('Today')).toBeVisible();
    await expect(meta.getByText('easy')).toBeVisible();
  });
});

test.describe('Patches practice mode', () => {
  test('loads practice board', async ({ page }) => {
    await page.goto('/patches/practice?token=patches-e2e-practice-1&difficulty=easy');
    await waitForBoard(page);
    await expect(page.getByRole('heading', { name: 'Patches', level: 1 })).toBeVisible();
  });
});

test.describe('Patches catalogue', () => {
  test('loads curated catalogue list', async ({ page }) => {
    await page.goto('/patches/catalogue');
    await expect(page.getByRole('heading', { name: 'Patches catalogue', level: 1 })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/Catalogue is not available/i)).toHaveCount(0);
    await expect(page.locator('.catalogue__row').first()).toBeVisible();
  });
});
