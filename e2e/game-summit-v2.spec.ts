import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';

/** Beta access for Summit plus fast, auto-advancing battle text (as game-summit.spec). */
async function setup(page: Page) {
  await page.route('**/v1/auth/me', async (route) => {
    let body: Record<string, unknown> = { accountsEnabled: false };
    try {
      body = (await (await route.fetch()).json()) as Record<string, unknown>;
    } catch {
      /* API unavailable: fall back to a guest */
    }
    const flags = Array.isArray(body.betaFlags) ? (body.betaFlags as string[]) : [];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ...body,
        isBetaTester: true,
        betaFlags: [...new Set([...flags, 'catalog.summit'])],
      }),
    });
  });
  await page.route('**/v1/billing/entitlement', (route) =>
    route.fulfill({
      json: {
        billingEnabled: false,
        plan: 'free',
        status: 'none',
        entitled: false,
        trialEndsAt: null,
        renewsAt: null,
        cancelAtPeriodEnd: false,
        source: 'none',
      },
    }),
  );
  await page.addInitScript(() => {
    localStorage.setItem('encore_analytics_notice_dismissed', '1');
    // Seed once: later loads keep what the page saved (the remembered tier).
    if (!localStorage.getItem('encore:summit-prefs')) {
      localStorage.setItem(
        'encore:summit-prefs',
        JSON.stringify({ textSpeed: 'fast', autoAdvance: true }),
      );
    }
  });
}

async function axe(page: Page, selector: string) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => null)),
    ),
  );
  return (await new AxeBuilder({ page }).include(selector).analyze()).violations;
}

test.describe('Summit v2', () => {
  test.beforeEach(async ({ page }) => setup(page));

  test('difficulty tiers: pick hard, keep it after a reload', async ({ page }) => {
    await page.goto('/summit/practice?seed=e2e-tiers');
    const tiers = page.getByRole('radiogroup', { name: 'Difficulty' });
    await expect(tiers).toBeVisible({ timeout: 30_000 });
    await expect(tiers.getByRole('radio', { name: 'Medium' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await tiers.getByRole('radio', { name: 'Hard' }).click();
    // Practice starts a fresh battle at the new tier.
    await expect(page).toHaveURL(/difficulty=hard&token=/);
    await expect(tiers.getByRole('radio', { name: 'Hard' })).toHaveAttribute(
      'aria-checked',
      'true',
      {
        timeout: 30_000,
      },
    );
    await expect(page.getByText('5 levels higher')).toBeVisible();
    // A new practice battle opens at the remembered tier (a saved one keeps its own).
    await page.goto('/summit/practice?token=e2e-tiers-next');
    await expect(page.getByRole('radio', { name: 'Hard' })).toHaveAttribute(
      'aria-checked',
      'true',
      { timeout: 30_000 },
    );
    expect(await axe(page, '.summit-tiers')).toEqual([]);
  });

  test('Kanto Classic runs Gen 1 rules in the browser engine', async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto('/summit-kanto/practice?seed=e2e-kanto');
    await expect(page.getByRole('heading', { name: 'Your practice six' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('heading', { name: "Giovanni's team" })).toBeVisible();
    // Gen 1 cards: no ability or item rows, one Special stat.
    const card = page.locator('.summit-teamcard').first();
    await expect(card.getByText('Ability')).toHaveCount(0);
    await expect(card.getByRole('columnheader', { name: 'Spc' })).toBeVisible();
    await page.getByRole('button', { name: 'Start battle' }).click();
    const result = page.getByRole('dialog', { name: /You beat Giovanni|Giovanni won|A draw/ });
    for (let turn = 0; turn < 2000 && !(await result.isVisible()); turn++) {
      const sheet = page.getByRole('dialog', { name: 'Choose your next Pokémon' });
      if (await sheet.isVisible()) {
        await sheet.locator('.summit-switch__option:not(:disabled)').first().click();
        continue;
      }
      const move = page.locator('.summit-move:not(:disabled)').first();
      if (await move.isVisible().catch(() => false)) {
        await move.click();
        continue;
      }
      await page.waitForTimeout(100);
    }
    await expect(result).toBeVisible();
  });

  test('the gauntlet hub lists the Elite Four and the Champion', async ({ page }) => {
    await page.goto('/summit-gauntlet');
    const lineup = page.getByRole('list', { name: 'Battles in order' });
    await expect(lineup).toBeVisible({ timeout: 30_000 });
    await expect(lineup.getByRole('listitem')).toHaveText([
      '1Lorelei',
      '2Bruno',
      '3Agatha',
      '4Lance',
      '5Blue (Champion)',
    ]);
  });

  test('the dex lists every species and passes axe', async ({ page }) => {
    await page.goto('/summit/dex');
    await expect(page.getByRole('heading', { name: 'Your dex' })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.summit-dex__card').first()).toBeVisible();
    await page.getByRole('button', { name: 'Not yet' }).click();
    expect(await axe(page, '.summit-dex')).toEqual([]);
  });

  test('the sandbox builds a legal custom set and adds it to the team', async ({ page }) => {
    await page.goto('/summit/sandbox');
    await expect(page.getByRole('heading', { name: 'Free battle' })).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole('button', { name: 'Build a custom set' }).click();
    const builder = page.getByRole('region', { name: 'Build a set (Gen 3)' });
    await expect(builder).toBeVisible({ timeout: 30_000 });
    await builder.getByLabel('Pokémon').selectOption('tyranitar');
    await builder.getByLabel('Nature').selectOption('Adamant');
    await builder.getByLabel('Move 1').selectOption('dragondance');
    await builder.getByLabel('Move 2').selectOption('earthquake');
    await builder.getByLabel('Atk').fill('252');
    await builder.getByLabel('HP').fill('300');
    await expect(builder.getByText('hp EVs must be 0-252.')).toBeVisible();
    await builder.getByLabel('HP').fill('252');
    expect(await axe(page, '.summit-setbuilder')).toEqual([]);
    await builder.getByRole('button', { name: 'Add to my team' }).click();
    await expect(page.getByRole('heading', { name: 'Your team (1 of 6)' })).toBeVisible();
    await expect(page.getByText('Custom', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Choose your lead' }).click();
    await expect(page.getByRole('heading', { name: /Tyranitar/ }).first()).toBeVisible();
  });
});
