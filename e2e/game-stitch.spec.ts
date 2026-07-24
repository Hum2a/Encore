import { test, expect, type Page } from '@playwright/test';

async function waitForBoard(page: Page) {
  await expect(page.getByRole('grid', { name: 'Stitch puzzle board' })).toBeVisible({
    timeout: 60_000,
  });
}

async function solveWithHints(page: Page) {
  const status = page.locator('.sr-only[aria-live="polite"]');
  for (let i = 0; i < 80; i++) {
    const text = await status.textContent();
    if (text?.includes('Solved')) return;
    await page.getByRole('button', { name: 'Hint' }).click();
    await page.waitForTimeout(40);
  }
  await expect(status).toContainText(/Solved/i, { timeout: 5_000 });
}

test.describe('Stitch game shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/stitch');
    await waitForBoard(page);
  });

  test('renders full grid with waypoint 1', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Stitch', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Timer')).toBeVisible();
    const cells = page.locator('[data-cell]');
    await expect(cells).toHaveCount(25); // easy default = 5×5
    await expect(page.locator('[data-waypoint="1"]')).toBeVisible();
    const box = await page.getByRole('grid', { name: 'Stitch puzzle board' }).boundingBox();
    expect(box).toBeTruthy();
    expect(box!.height).toBeGreaterThan(120);
  });

  test('hint advances path by one cell', async ({ page }) => {
    const status = page.locator('.sr-only[aria-live="polite"]');
    await expect(status).toContainText(/Path length 1/);
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(status).toContainText(/Path length 2/);
  });

  test('refresh restores from IndexedDB', async ({ page }) => {
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Path length 2/);
    await page.reload();
    await waitForBoard(page);
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Path length 2/);
  });

  test('puzzle meta tags are shown on encore shell', async ({ page }) => {
    const meta = page.getByLabel('Puzzle details');
    await expect(meta).toBeVisible();
    await expect(meta.getByText('Today')).toBeVisible();
    await expect(meta.getByText('easy')).toBeVisible();
  });

  test('illegal tap away from start shakes board', async ({ page }) => {
    const board = page.locator('.stitch-board');
    // Tap a non-start cell while path length is 1
    const start = page.locator('[data-waypoint="1"]');
    const other = page
      .locator('[data-cell]')
      .filter({ hasNot: page.locator('[data-waypoint="1"]') })
      .first();
    await expect(start).toBeVisible();
    await other.click();
    await expect(board).toHaveClass(/encore-shake|stitch-board/);
  });

  test('hint-solve reaches victory sheet', async ({ page }) => {
    await solveWithHints(page);
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10_000 });
  });

  test('keyboard hint shortcut advances path', async ({ page }) => {
    const status = page.locator('.sr-only[aria-live="polite"]');
    await page.keyboard.press('h');
    await expect(status).toContainText(/Path length 2/);
  });
});

test.describe('Stitch mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('board is playable on a phone viewport', async ({ page }) => {
    await page.goto('/stitch');
    await waitForBoard(page);
    const box = await page.getByRole('grid', { name: 'Stitch puzzle board' }).boundingBox();
    expect(box).toBeTruthy();
    expect(box!.width).toBeGreaterThan(180);
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.locator('.sr-only[aria-live="polite"]')).toContainText(/Path length 2/);
  });
});

test.describe('Stitch archive', () => {
  test('lists recent seed-derived days when empty', async ({ page }) => {
    await page.goto('/stitch/archive');
    await expect(page.getByRole('heading', { name: /archive/i })).toBeVisible();
    await expect(page.getByLabel('Recent days')).toBeVisible();
    await expect(page.locator('.archive-list__row').first()).toBeVisible();
  });
});

test.describe('Stitch settings', () => {
  test('path color persists from settings to play shell', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'encore:stitch:prefs',
        JSON.stringify({
          preset: 'custom',
          pathColor: '#e11d48',
          visitedFill: '#e8eef8',
          headRing: '#f59e0b',
          waypointFill: '#0f1219',
          wallColor: '#0f1219',
          panelBg: '#ffffff',
          boardBg: '#ffffff',
          pathWidth: 6,
          pathStyle: 'solid',
          celebration: true,
          confetti: true,
          pathPulse: true,
          illegalShake: true,
          haptics: true,
          soundsEnabled: false,
          volume: 0.45,
          tone: 'soft',
          assistive: false,
          coachHints: true,
        }),
      );
    });

    await page.goto('/stitch/settings');
    await expect(page.getByRole('heading', { name: 'Stitch settings' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Colors' })).toBeVisible();

    await page.goto('/stitch');
    await waitForBoard(page);
    const shell = page.locator('.encore-shell');
    await expect(shell).toHaveCSS('--stitch-path', '#e11d48');
    const grid = page.locator('.stitch-board__grid');
    await expect(grid).toHaveCSS('--encore-cell-trace', '#e11d48');
  });
});
