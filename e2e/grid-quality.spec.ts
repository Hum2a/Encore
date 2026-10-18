import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { practiceSeed } from '@encore/engine-core';
import { needleGameModule } from '@encore/game-needle';

test.setTimeout(90_000);
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('encore_analytics_notice_dismissed', '1');
  });
});

for (const game of ['stitch', 'quilt', 'weave']) {
  test(`${game}: phone navigation stays inside the viewport and links are clickable`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/${game}/practice`);
    await expect(page.getByRole('grid')).toBeVisible({ timeout: 30000 });
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        .toBe(true);
      await expect(page.getByRole('navigation', { name: 'Game modes' })).toBeVisible();
      const nav = page.getByRole('navigation', { name: 'Game modes' });
      await nav.getByRole('link', { name: 'Archive', exact: true }).click();
      await expect(
        page.getByRole('heading', { name: `${game[0]!.toUpperCase()}${game.slice(1)} archive` }),
      ).toBeVisible({ timeout: 30000 });
      await page.getByRole('link', { name: 'Practice', exact: true }).click();
      await expect(page.getByRole('grid')).toBeVisible({ timeout: 30000 });
    }
  });
}

test('Weave letter entry does not invoke shell Hint or Undo', async ({ page }) => {
  await page.goto('/weave/practice');
  const board = page.getByRole('grid', { name: 'Weave puzzle board' });
  await expect(board).toBeVisible();
  await page.getByRole('button', { name: 'Hint', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'Hint confirm' });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'Use hint', exact: true }).click();
  await expect(page.locator('.weave-tray__count')).toContainText('1 letter');
  const head = board.locator('.weave-cell--head');
  await head.focus();
  await page.keyboard.press('h');
  await expect(confirmation).toHaveCount(0);
  await page.keyboard.press('u');
  await expect(page.locator('.weave-tray__count')).toContainText(/letter/);
});

test('Needle reports a decoy and pauses the clock while rules are open', async ({ page }) => {
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: { accountsEnabled: false, isBetaTester: true, betaFlags: ['catalog.needle'] },
    }),
  );
  const { puzzle, solution } = needleGameModule.generate({
    seed: practiceSeed('needle', 'grid-quality'),
    difficulty: 'easy',
  });
  await page.goto('/needle/practice?seed=grid-quality&difficulty=easy');
  await expect(page.getByRole('dialog', { name: 'Needle', exact: true })).toBeVisible();
  // Hold the first-run dialog across several timer ticks.
  await page.waitForTimeout(1200);
  await expect(page.locator('.shell-day-score-timer')).toHaveText('0:00');
  await page
    .getByRole('dialog', { name: 'Needle', exact: true })
    .getByRole('button', { name: 'Got it', exact: true })
    .click();
  const choices = page.getByRole('group', { name: 'Category choices' });
  const wrong = puzzle.choices.find((_, index) => index !== solution.index)!;
  await choices.getByRole('button', { name: wrong, exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'That category does not fit' }),
  ).toBeVisible();
  await choices.getByRole('button', { name: puzzle.choices[solution.index]!, exact: true }).click();
  const result = page.getByRole('dialog', { name: 'Puzzle solved' });
  await expect(result).toBeVisible();
  await expect(result).toContainText('Hints used');
  await expect(result).not.toContainText('Best guesses');
  await expect(result).not.toContainText('Copy with path');
  await expect(result.getByRole('button', { name: 'Next puzzle', exact: true })).toBeVisible();
  await result.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Undo/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Reset', exact: true })).toBeDisabled();
});

for (const game of ['lattice', 'polar', 'crest']) {
  test(`${game}: accessible cells support keyboard and pointer play`, async ({ page }) => {
    await page.route('**/v1/auth/me', (route) =>
      route.fulfill({
        json: { accountsEnabled: false, isBetaTester: true, betaFlags: [`catalog.${game}`] },
      }),
    );
    await page.goto(`/${game}/practice`);
    const rules = page.getByRole('dialog');
    await expect(rules).toBeVisible();
    await rules.getByRole('button', { name: 'Got it', exact: true }).click();
    const board = page.getByRole('grid');
    const first = board.locator('[data-grid-cell="0"]');
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await expect(board.locator('[data-grid-cell="1"]')).toBeFocused();
    const editable = board.getByRole('button', { name: /editable/ }).first();
    await editable.focus();
    await page.keyboard.press(game === 'crest' ? 'Space' : '1');
    await expect(editable).toHaveAttribute('aria-label', /, (1|ink|mark), editable/);
    await expect(page.getByRole('button', { name: /^Undo/ })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Reset', exact: true })).toHaveCount(1);
    const axe = await new AxeBuilder({ page }).include('[role="grid"]').analyze();
    expect(axe.violations).toEqual([]);
    await page.getByRole('button', { name: /^Undo/ }).click();
    await editable.click();
    if (game !== 'crest')
      await page
        .getByRole('button', {
          name: game === 'polar' ? 'Ink' : /^Digit 1,/,
          exact: game === 'polar',
        })
        .click();
    await expect(editable).toHaveAttribute('aria-label', /, (1|ink|mark), editable/);
  });
}

test('ordinary token practice retains each difficulty after switching and reload', async ({
  page,
}) => {
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: { accountsEnabled: false, isBetaTester: true, betaFlags: ['catalog.lattice'] },
    }),
  );
  await page.goto('/lattice/practice?token=grid-difficulty-regression&difficulty=easy');
  await page.getByRole('dialog').getByRole('button', { name: 'Got it', exact: true }).click();
  const editable = page
    .getByRole('grid')
    .getByRole('button', { name: /editable/ })
    .first();
  const index = await editable.getAttribute('data-grid-cell');
  await editable.focus();
  await page.keyboard.press('1');
  await expect(editable).toHaveAttribute('aria-label', /, 1, editable/);
  await page.getByRole('combobox', { name: 'Difficulty' }).selectOption('hard');
  await expect(page.locator('.play-meta-tag--hard')).toBeVisible();
  await page.getByRole('combobox', { name: 'Difficulty' }).selectOption('easy');
  await expect(page.getByRole('grid').locator(`[data-grid-cell="${index}"]`)).toHaveAttribute(
    'aria-label',
    /, 1, editable/,
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('grid').locator(`[data-grid-cell="${index}"]`)).toHaveAttribute(
    'aria-label',
    /, 1, editable/,
  );
});
