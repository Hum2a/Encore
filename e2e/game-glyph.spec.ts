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

function markGuess(guess: string, answer: string): Array<'correct' | 'present' | 'absent'> {
  const result: Array<'correct' | 'present' | 'absent'> = Array.from(
    { length: guess.length },
    () => 'absent',
  );
  const remaining: Record<string, number> = {};
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === answer[i]) result[i] = 'correct';
    else remaining[answer[i]!] = (remaining[answer[i]!] ?? 0) + 1;
  }
  for (let i = 0; i < guess.length; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i]!;
    const left = remaining[ch] ?? 0;
    if (left > 0) {
      result[i] = 'present';
      remaining[ch] = left - 1;
    }
  }
  return result;
}

function violatesHardMode(draft: string, previous: string, answer: string): boolean {
  const marks = markGuess(previous, answer);
  for (let i = 0; i < marks.length; i++) {
    if (marks[i] === 'correct' && draft[i] !== previous[i]) return true;
  }
  const need: Record<string, number> = {};
  const used: Record<string, number> = {};
  for (let i = 0; i < marks.length; i++) {
    if (marks[i] === 'present') need[previous[i]!] = (need[previous[i]!] ?? 0) + 1;
  }
  for (const ch of draft) used[ch] = (used[ch] ?? 0) + 1;
  for (const [ch, n] of Object.entries(need)) {
    if ((used[ch] ?? 0) < n) return true;
  }
  return false;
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
    await expect(page.getByRole('heading', { name: 'Grid logic', level: 3 })).toBeVisible();
    await expect(page.getByText('Like LinkedIn puzzles')).toBeVisible();
    await page.getByRole('tab', { name: /Wordle/i }).click();
    await expect(page.getByRole('heading', { name: 'Letter guess', level: 3 })).toBeVisible();
    await expect(page.getByText('Like Wordle')).toBeVisible();
    await expect(page.locator('.home-letter-ladder')).toBeVisible();
    await expect(page.locator('.home-letter-grid')).toBeVisible();
    await expect(page.getByText("Today's recommended")).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Glyph Octo', level: 3 })).toBeVisible();
  });
});

test.describe('Glyph public access', () => {
  test('public daily access without beta lock', async ({ page }) => {
    await page.goto('/glyph');
    await waitForGlyphBoard(page);
    await expect(page.getByText('This game is in closed beta.')).toHaveCount(0);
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
    await expect(page.locator('.glyph-reject')).toHaveText(/not in word list/i);
  });

  test('accepts a second word from the on-screen keyboard', async ({ page }) => {
    const catalogue = await loadCatalogue(page, 'glyph-v5.json');
    const first = catalogue.puzzles[0]!;
    const [answer] = answersFromEncoded(first.encoded);
    const misses = catalogue.puzzles
      .slice(1)
      .map((p) => answersFromEncoded(p.encoded)[0])
      .filter((w): w is string => Boolean(w) && w !== answer);
    expect(misses.length).toBeGreaterThanOrEqual(2);

    await page.goto(`/glyph/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page);
    await typeOnScreen(page, misses[0]!);
    await page.getByRole('button', { name: 'Enter' }).click();
    await expect(
      page.locator('.glyph-tile--absent, .glyph-tile--present, .glyph-tile--correct'),
    ).toHaveCount(5);

    await typeOnScreen(page, misses[1]!);
    await expect(page.getByLabel(`${misses[1]![0]}, current`)).toBeVisible();
    await page.getByRole('button', { name: 'Enter' }).click();
    await expect(page.getByText('2 / 6')).toBeVisible();
  });

  test('shows hard-mode reject copy', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('encore:glyph:prefs', JSON.stringify({ hardMode: true }));
    });
    const catalogue = await loadCatalogue(page, 'glyph-v5.json');
    const first = catalogue.puzzles[0]!;
    const [answer] = answersFromEncoded(first.encoded);
    const pool = catalogue.puzzles
      .map((p) => answersFromEncoded(p.encoded)[0])
      .filter((w): w is string => Boolean(w) && w !== answer);
    const previous = pool.find((w) => markGuess(w, answer!).some((m) => m !== 'absent'));
    const blocked = pool.find((w) => previous && violatesHardMode(w, previous, answer!));
    expect(previous).toBeTruthy();
    expect(blocked).toBeTruthy();

    await page.goto(`/glyph/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page);
    await expect(page.getByText('Hard mode')).toBeVisible();
    await typeOnScreen(page, previous!);
    await page.getByRole('button', { name: 'Enter' }).click();
    await typeOnScreen(page, blocked!);
    await page.getByRole('button', { name: 'Enter' }).click();
    await expect(page.locator('.glyph-reject')).toHaveText('Hard mode: reuse revealed letters');
  });

  test('solves a catalogue puzzle to the victory sheet', async ({ page }) => {
    const catalogue = await loadCatalogue(page, 'glyph-v5.json');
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
    const catalogue = await loadCatalogue(page, 'glyph-v5.json');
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
    const catalogue = await loadCatalogue(page, 'glyph-duo-v3.json');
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
    const catalogue = await loadCatalogue(page, 'glyph-trio-v3.json');
    const first = catalogue.puzzles[0]!;
    await page.goto(`/glyph-trio/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page, 3);
    await expect(page.getByRole('heading', { name: 'Glyph Trio', level: 1 })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Board 3 of 3' })).toBeVisible();
  });

  test('Octo loads eight boards', async ({ page }) => {
    const catalogue = await loadCatalogue(page, 'glyph-octo-v3.json');
    const first = catalogue.puzzles[0]!;
    await page.goto(`/glyph-octo/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page, 8);
    await expect(page.getByRole('heading', { name: 'Glyph Octo', level: 1 })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Board 8 of 8' })).toBeVisible();
  });
});

test.describe('Glyph settings', () => {
  test.beforeEach(async ({ page }) => {
    await unlockGlyphBeta(page);
  });

  for (const { id, title } of [
    { id: 'glyph', title: 'Glyph' },
    { id: 'glyph-duo', title: 'Glyph Duo' },
    { id: 'glyph-octo', title: 'Glyph Octo' },
  ] as const) {
    test(`${title} settings uses sectioned chrome`, async ({ page }) => {
      await page.goto(`/${id}/settings`);
      await expect(page.getByRole('heading', { name: `${title} settings` })).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.getByRole('heading', { name: 'Preview' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Presets' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Colors' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Play' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Effects' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Sound' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Accessibility' })).toBeVisible();
      await expect(page.getByText('Hard mode', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Reset to defaults' })).toBeVisible();
    });
  }

  test('pins the keyboard on a narrow viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    const catalogue = await loadCatalogue(page, 'glyph-v5.json');
    const first = catalogue.puzzles[0]!;
    await page.goto(`/glyph/practice?token=${first.token}&difficulty=${first.difficulty}`);
    await waitForGlyphBoard(page);
    const keyboard = page.getByRole('group', { name: 'Letter keyboard' });
    await expect(keyboard).toBeVisible();
    await expect
      .poll(async () => keyboard.evaluate((el) => getComputedStyle(el).position))
      .toBe('sticky');
  });
});
