import { test, expect, type Page } from '@playwright/test';

type CatalogueFile = {
  puzzles: Array<{ token: string; difficulty: string; encoded: string }>;
};

async function unlockGlyphBeta(page: Page) {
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
          betaFlags: Array.from(new Set([...flags, 'catalog.glyph'])),
        }),
      });
    } catch {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accountsEnabled: false,
          isBetaTester: true,
          betaFlags: ['catalog.glyph'],
        }),
      });
    }
  });
}

async function waitForGlyphBoard(page: Page, boards = 1) {
  const label = boards === 1 ? 'Letter grid' : `Board 1 of ${boards}`;
  await expect(page.getByRole('group', { name: label })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('group', { name: 'Letter keyboard' })).toBeVisible();
}

function answersFromEncoded(encoded: string): string[] {
  const last = encoded.split('|').pop() ?? '';
  return last.split(',').filter(Boolean);
}

async function typeOnScreen(page: Page, word: string) {
  for (const ch of word) {
    await page.getByRole('button', { name: ch, exact: true }).click();
  }
}

async function loadCatalogue(page: Page, file: string): Promise<CatalogueFile> {
  const res = await page.request.get(`/catalogues/${file}`);
  expect(res.ok()).toBeTruthy();
  return (await res.json()) as CatalogueFile;
}

test.describe('Glyph home families', () => {
  test('lists Letter guess and Grid logic', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Daily puzzles')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Letter guess', level: 3 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Grid logic', level: 3 })).toBeVisible();
  });
});

test.describe('Glyph beta lock', () => {
  test('locks daily for non-testers', async ({ page }) => {
    await page.goto('/glyph');
    await expect(page.getByText('This game is in closed beta.')).toBeVisible({ timeout: 30_000 });
  });
});

test.describe('Glyph classic', () => {
  test.beforeEach(async ({ page }) => {
    await unlockGlyphBeta(page);
  });

  test('loads daily, types, rejects unknown, and hides Hint', async ({ page }) => {
    await page.goto('/glyph');
    await waitForGlyphBoard(page);
    await expect(page.getByRole('heading', { name: 'Glyph', level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hint' })).toHaveCount(0);

    await page.keyboard.type('cra');
    await expect(page.getByLabel('C, current')).toBeVisible();
    await page.keyboard.press('Backspace');
    await expect(page.getByLabel('R, current')).toBeVisible();

    await typeOnScreen(page, 'QWXYZ');
    await page.getByRole('button', { name: 'Enter' }).click();
    await expect(page.locator('.glyph-live')).toContainText(/not accepted/i);
  });

  test('solves a catalogue puzzle to the victory sheet', async ({ page }) => {
    const catalogue = await loadCatalogue(page, 'glyph-v1.json');
    const first = catalogue.puzzles[0]!;
    const [answer] = answersFromEncoded(first.encoded);
    expect(answer).toMatch(/^[A-Z]{5}$/);

    await page.goto(`/glyph/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page);
    await page.keyboard.type(answer!.toLowerCase());
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Puzzle solved' })).toBeVisible({
      timeout: 10_000,
    });
  });

  test('shows the lose sheet after six misses', async ({ page }) => {
    const catalogue = await loadCatalogue(page, 'glyph-v1.json');
    const first = catalogue.puzzles[0]!;
    const [answer] = answersFromEncoded(first.encoded);
    const misses = catalogue.puzzles
      .slice(1)
      .map((p) => answersFromEncoded(p.encoded)[0])
      .filter((w): w is string => Boolean(w) && w !== answer)
      .slice(0, 6);
    expect(misses).toHaveLength(6);

    await page.goto(`/glyph/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page);
    for (const word of misses) {
      await page.keyboard.type(word.toLowerCase());
      await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('dialog', { name: 'Puzzle failed' })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(`Answer: ${answer}`)).toBeVisible();
  });
});

test.describe('Glyph Duo and Trio', () => {
  test.beforeEach(async ({ page }) => {
    await unlockGlyphBeta(page);
  });

  test('Duo applies one guess across two boards then solves', async ({ page }) => {
    const catalogue = await loadCatalogue(page, 'glyph-duo-v1.json');
    const first = catalogue.puzzles[0]!;
    const answers = answersFromEncoded(first.encoded);
    expect(answers).toHaveLength(2);

    await page.goto(`/glyph-duo/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page, 2);
    await expect(page.getByRole('heading', { name: 'Glyph Duo', level: 1 })).toBeVisible();

    await page.keyboard.type(answers[0]!.toLowerCase());
    await page.keyboard.press('Enter');
    await expect(page.locator('.glyph-grid--solved')).toHaveCount(1);

    if (answers[1] !== answers[0]) {
      await page.keyboard.type(answers[1]!.toLowerCase());
      await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('dialog', { name: 'Puzzle solved' })).toBeVisible({
      timeout: 10_000,
    });
  });

  test('Trio loads three boards', async ({ page }) => {
    const catalogue = await loadCatalogue(page, 'glyph-trio-v1.json');
    const first = catalogue.puzzles[0]!;
    await page.goto(`/glyph-trio/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page, 3);
    await expect(page.getByRole('heading', { name: 'Glyph Trio', level: 1 })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Board 3 of 3' })).toBeVisible();
  });
});
