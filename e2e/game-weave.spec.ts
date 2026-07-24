import { test, expect, type Page } from '@playwright/test';

async function waitForBoard(page: Page) {
  await expect(page.getByRole('grid', { name: 'Weave puzzle board' })).toBeVisible({
    timeout: 90_000,
  });
}

test.describe('Weave game shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/weave');
    await waitForBoard(page);
  });

  test('renders board and hidden word bank', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Weave', level: 1 })).toBeVisible();
    const bank = page.getByLabel('Word bank');
    await expect(bank).toBeVisible();
    // Spoilers hidden: placeholders only, no plaintext answers
    await expect(bank.locator('.weave-wordbank__ph').first()).toBeVisible();
    await expect(bank).not.toContainText(/[A-Z]{3,}/);
    const cells = page.locator('[data-testid^="weave-cell-"]');
    await expect(cells.first()).toBeVisible();
    await expect(cells).toHaveCount(16); // easy 4×4
  });

  test('hint starts a path on the board', async ({ page }) => {
    const status = page.locator('.sr-only[aria-live="polite"]');
    await expect(status).toContainText(/Completed 0/);
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(page.locator('.weave-cell--head, .weave-cell--visited').first()).toBeVisible();
  });

  test('settings path color persists', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'encore:weave:prefs',
        JSON.stringify({
          preset: 'custom',
          pathColor: '#0d9488',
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
    await page.goto('/weave/settings');
    await expect(page.getByRole('heading', { name: 'Weave settings' })).toBeVisible();
    await page.goto('/weave');
    await waitForBoard(page);
    await expect(page.locator('.weave-shell')).toHaveCSS('--weave-path', '#0d9488');
  });
});
