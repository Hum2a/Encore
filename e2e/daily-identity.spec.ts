import { test, expect, type Page } from '@playwright/test';

async function waitForStitchBoard(page: Page) {
  await expect(page.getByRole('grid', { name: 'Stitch puzzle board' })).toBeVisible({
    timeout: 60_000,
  });
}

test.describe('Daily identity', () => {
  test.setTimeout(60_000);
  test('ignores a legacy undated daily save', async ({ page }) => {
    await page.addInitScript(() => {
      const open = indexedDB.open('encore', 2);
      open.onupgradeneeded = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('play-state')) db.createObjectStore('play-state');
      };
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('play-state', 'readwrite');
        tx.objectStore('play-state').put(
          {
            puzzle: { rows: 5, cols: 5, waypoints: [], walls: [], version: 2 },
            playState: { puzzle: {}, path: [] },
            difficulty: 'easy',
            elapsedMs: 0,
          },
          'stitch:daily',
        );
      };
    });

    await page.goto('/stitch');
    await waitForStitchBoard(page);
    await expect(page.locator('[data-cell]')).toHaveCount(25);
    await expect(page.locator('[data-waypoint="1"]')).toBeVisible();
  });

  test('daily and archive dates do not share a board slot', async ({ page }) => {
    await page.goto('/stitch');
    await waitForStitchBoard(page);
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Path length 2/);

    await page.goto('/stitch/d/2026-01-01?difficulty=easy');
    await waitForStitchBoard(page);
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Path length 1/);

    await page.goto('/stitch');
    await waitForStitchBoard(page);
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Path length 2/);
  });
});
