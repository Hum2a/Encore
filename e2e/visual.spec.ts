import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

test.describe('Visual regression', () => {
  test('stub board baseline', async ({ page }) => {
    await page.goto('/stub');
    await expect(page.getByRole('grid', { name: 'Stub puzzle board' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page).toHaveScreenshot('stub-daily.png', {
      maxDiffPixelRatio: 0.02,
      animations: 'disabled',
    });
  });
});

// Summit fixtures gallery (dev only): every recorded UI state for every skin.
const summitFixtures = (
  JSON.parse(
    readFileSync(
      new URL('../apps/web/src/games/summit/dev/ui-fixtures.json', import.meta.url),
      'utf8',
    ),
  ) as { fixtures: Array<{ id: string }> }
).fixtures.map((f) => f.id);
const summitSkins = ['encore', 'gba-classic', 'gen5-animated'];

test.describe('Summit fixtures', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('encore_analytics_notice_dismissed', '1');
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  for (const skin of summitSkins) {
    for (const id of summitFixtures) {
      test(`${id} (${skin})`, async ({ page }) => {
        await page.goto(`/summit/dev/fixtures?fixture=${id}&skin=${skin}`);
        const item = page.locator(`[data-fixture="${id}"][data-skin="${skin}"]`);
        await expect(item).toBeVisible({ timeout: 30_000 });
        // Sprites are sized from the manifest; load every one (lazy ones too) before capture.
        await page.evaluate(() =>
          document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
            (img as HTMLImageElement).loading = 'eager';
          }),
        );
        await page.waitForFunction(() =>
          [...document.images].every((img) => img.complete && img.naturalWidth > 0),
        );
        await expect(item).toHaveScreenshot(`summit-${id}-${skin}.png`, {
          animations: 'disabled',
          maxDiffPixelRatio: 0.02,
        });
      });
    }
  }
});
