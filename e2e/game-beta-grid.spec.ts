import { test, expect, type Page } from '@playwright/test';

const GAMES = [
  {
    id: 'polar',
    title: 'Polar',
    board: 'Polar puzzle board',
    role: 'grid' as const,
    flag: 'catalog.polar',
  },
  {
    id: 'crest',
    title: 'Crest',
    board: 'Crest puzzle board',
    role: 'grid' as const,
    flag: 'catalog.crest',
  },
  { id: 'rung', title: 'Rung', board: 'Rung ladder', role: 'list' as const, flag: 'catalog.rung' },
  {
    id: 'needle',
    title: 'Needle',
    board: 'Category choices',
    role: 'group' as const,
    flag: 'catalog.needle',
  },
];

async function unlockBeta(page: Page, flag: string) {
  await page.route('**/v1/auth/me', async (route) => {
    try {
      const response = await route.fetch();
      const body = (await response.json()) as Record<string, unknown>;
      const flags = Array.isArray(body.betaFlags) ? (body.betaFlags as string[]) : [];
      await route.fulfill({
        status: response.status(),
        contentType: 'application/json',
        body: JSON.stringify({
          ...body,
          isBetaTester: true,
          betaFlags: Array.from(new Set([...flags, flag])),
        }),
      });
    } catch {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accountsEnabled: false,
          isBetaTester: true,
          betaFlags: [flag],
        }),
      });
    }
  });
}

for (const game of GAMES) {
  test.describe(`${game.id} beta shell`, () => {
    test.beforeEach(async ({ page }) => {
      await unlockBeta(page, game.flag);
      await page.goto(`/${game.id}`);
      await expect(page.getByRole('heading', { name: game.title, level: 1 })).toBeVisible();
      await expect(page.getByRole(game.role, { name: game.board })).toBeVisible({
        timeout: 60_000,
      });
      for (let i = 0; i < 3; i++) {
        const gotIt = page.getByRole('button', { name: 'Got it' });
        if ((await gotIt.count()) === 0) break;
        await gotIt.first().click();
      }
    });

    test('hint survives a reload and a reject does not solve', async ({ page }) => {
      const status = page.locator('.sr-only[aria-live="polite"]').last();
      await expect(status).not.toContainText('Solved');

      if (game.id === 'polar') {
        await page.getByRole('button', { name: 'Clear' }).click();
      } else if (game.id === 'crest') {
        await page.locator('.crest-cell--given').first().click();
      } else if (game.id === 'rung') {
        await page.getByLabel('Rung 2').fill('ZZZZ');
      }
      await expect(status).not.toContainText('Solved');

      await page.getByRole('button', { name: 'Hint' }).first().click();
      if (game.id !== 'rung') await expect(status).not.toContainText('Solved');
      const afterHint = ((await status.textContent()) ?? '').trim();
      expect(afterHint.length).toBeGreaterThan(0);

      await page.reload();
      await expect(page.getByRole(game.role, { name: game.board })).toBeVisible({
        timeout: 60_000,
      });
      await expect(status).toContainText(afterHint);
    });
  });
}

test.describe('meld public shell', () => {
  test('opens for a non-tester and a hint survives reload', async ({ page }) => {
    await page.route('**/v1/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accountsEnabled: false,
          isBetaTester: false,
          betaFlags: [],
        }),
      });
    });
    await page.goto('/meld');
    await expect(page.getByRole('heading', { name: 'Meld', level: 1 })).toBeVisible();
    await expect(page.getByRole('grid', { name: 'Meld puzzle board' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText('This game is in closed beta.')).toHaveCount(0);
    for (let i = 0; i < 3; i++) {
      const gotIt = page.getByRole('button', { name: 'Got it' });
      if ((await gotIt.count()) === 0) break;
      await gotIt.first().click();
    }

    const status = page.locator('.sr-only[aria-live="polite"]').last();
    await expect(status).not.toContainText('Solved');
    await page.getByRole('button', { name: 'Hint' }).first().click();
    await expect(status).not.toContainText('Solved');
    const afterHint = ((await status.textContent()) ?? '').trim();
    expect(afterHint.length).toBeGreaterThan(0);
    await page.reload();
    await expect(page.getByRole('grid', { name: 'Meld puzzle board' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(status).toContainText(afterHint);
  });
});
