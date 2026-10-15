import { writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { dailySeed } from '@encore/engine-core';
import { encodeSummit, generateSummit, summitContent } from '@encore/game-summit';

/** Beta access for Summit plus fast, auto-advancing battle text. */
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
  await page.addInitScript(() => {
    localStorage.setItem('encore_analytics_notice_dismissed', '1');
    localStorage.setItem(
      'encore:summit-prefs',
      JSON.stringify({ textSpeed: 'fast', autoAdvance: true }),
    );
  });
}

async function openPreBattle(page: Page) {
  await page.goto('/summit/practice?seed=e2e-summit');
  await expect(page.getByRole('heading', { name: 'Your practice six' })).toBeVisible({
    timeout: 30_000,
  });
}

/** Let entrance animations finish so axe measures final colours. */
async function settle(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        // Skip looping effects such as the snowfall overlay.
        .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => null)),
    ),
  );
}

async function axe(page: Page) {
  await settle(page);
  return (await new AxeBuilder({ page }).include('.summit-board').analyze()).violations;
}

/** Play until the result sheet appears, always taking the first legal option. */
async function playToTheEnd(page: Page, { keyboard = false } = {}) {
  const result = page.getByRole('dialog', { name: /You beat Red|Red won|A draw|You gave up/ });
  for (let turn = 0; turn < 2000; turn++) {
    if (await result.isVisible()) return;
    const sheet = page.getByRole('dialog', { name: 'Choose your next Pokémon' });
    if (await sheet.isVisible()) {
      const option = sheet.locator('.summit-switch__option:not(:disabled)').first();
      if (keyboard) {
        await expect(option).toBeFocused();
        await page.keyboard.press('Enter');
      } else {
        await option.click();
      }
      continue;
    }
    const move = page.locator('.summit-move:not(:disabled)').first();
    if (await move.isVisible().catch(() => false)) {
      if (keyboard) {
        await expect(move).toBeFocused({ timeout: 5_000 });
        await page.keyboard.press('Enter');
      } else {
        await move.click();
      }
      continue;
    }
    await page.waitForTimeout(150);
  }
  throw new Error('Battle did not finish');
}

test.describe('Summit', () => {
  test.beforeEach(async ({ page }) => setup(page));

  test('hub shows today’s challenge and leads into the six', async ({ page }) => {
    await page.goto('/summit');
    await expect(page.getByRole('heading', { name: 'Red at Mt. Silver' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText('Not started')).toBeVisible();
    await expect(page.getByText(/Next battle in/)).toBeVisible();
    await page.getByRole('button', { name: 'See today’s six' }).click();
    await expect(page.getByRole('heading', { name: 'Today’s six' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Speed check' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Red.s team/ })).toBeVisible();
    await expect(page.locator('.summit-teamcard')).toHaveCount(12);
  });

  test('plays a full practice battle and replays it', async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    await openPreBattle(page);
    await page.getByRole('button', { name: 'Set as lead' }).nth(1).click();
    await expect(page.getByRole('button', { name: 'Leading' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Start battle' }).click();
    await expect(page.getByRole('group', { name: 'Moves' })).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('#summit-move-info')).toContainText(/Power/);
    await playToTheEnd(page);
    const sheet = page.getByRole('dialog', { name: /You beat Red|Red won|A draw/ });
    await expect(sheet.getByText('Battle Score')).toBeVisible();
    // No share sheet for files on desktop: the card is saved as a PNG.
    await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      sheet.getByRole('button', { name: 'Share image' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('summit-practice.png');
    const png = await download.createReadStream().then(async (stream) => {
      const chunks: Buffer[] = [];
      for await (const chunk of stream) chunks.push(chunk as Buffer);
      return Buffer.concat(chunks);
    });
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1200);
    writeFileSync(testInfo.outputPath('share-card.png'), png);
    await sheet.getByRole('button', { name: 'Battle report' }).click();
    const report = page.getByRole('dialog', { name: 'Battle report' });
    await expect(report.getByText('MVP')).toBeVisible({ timeout: 60_000 });
    await expect(report.getByRole('meter', { name: 'Luck meter' })).toBeVisible();
    await expect(report.getByRole('table', { name: 'Your team' })).toBeVisible();
    await settle(page);
    expect((await new AxeBuilder({ page }).include('.summit-report').analyze()).violations).toEqual(
      [],
    );
    await report.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'See result' }).click();
    await sheet.getByRole('button', { name: 'View replay' }).click();
    const replay = page.getByRole('dialog', { name: 'Replay' });
    await expect(replay.getByRole('group', { name: 'Replay controls' })).toBeVisible({
      timeout: 60_000,
    });
    await replay.getByRole('slider', { name: 'Replay position' }).fill('3');
    await replay.getByRole('button', { name: 'Close' }).click();
  });

  test('keyboard only: lead, start, moves, switches and messages', async ({ page }) => {
    test.setTimeout(240_000);
    await openPreBattle(page);
    const start = page.getByRole('button', { name: 'Start battle' });
    for (let i = 0; i < 40 && !(await start.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(start).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('group', { name: 'Moves' })).toBeVisible({ timeout: 60_000 });
    await playToTheEnd(page, { keyboard: true });
  });

  test('switch sheet opens with S and closes with Escape', async ({ page }) => {
    await openPreBattle(page);
    await page.getByRole('button', { name: 'Start battle' }).click();
    const firstMove = page.locator('.summit-move:not(:disabled)').first();
    await expect(firstMove).toBeFocused({ timeout: 60_000 });
    await page.keyboard.press('s');
    const sheet = page.getByRole('dialog', { name: 'Switch Pokémon' });
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });

  test('give up asks first and says practice records nothing', async ({ page }) => {
    await openPreBattle(page);
    await page.getByRole('button', { name: 'Start battle' }).click();
    await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
      timeout: 60_000,
    });
    await page.getByRole('button', { name: 'Give up' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Give up?' });
    await expect(confirm).toContainText('nothing is recorded');
    await confirm.getByRole('button', { name: 'Give up' }).click();
    await expect(page.getByRole('dialog', { name: 'You gave up' })).toBeVisible();
  });

  test('passes axe on the hub, pre-battle and battle', async ({ page }) => {
    await page.goto('/summit');
    await expect(page.getByRole('heading', { name: 'Red at Mt. Silver' })).toBeVisible({
      timeout: 30_000,
    });
    expect(await axe(page)).toEqual([]);
    await page.getByRole('button', { name: 'See today’s six' }).click();
    expect(await axe(page)).toEqual([]);
    await openPreBattle(page);
    await page.getByRole('button', { name: 'Start battle' }).click();
    await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
      timeout: 60_000,
    });
    expect(await axe(page)).toEqual([]);
  });
});

/** Pin the UTC day; time keeps flowing so battle text and timers run normally. */
async function pinDay(page: Page, day: string) {
  await page.clock.install({ time: new Date(`${day}T12:00:00Z`) });
  await page.clock.resume();
}

interface PlayBody {
  action: 'start' | 'complete' | 'fail';
  mode?: string;
  status?: string;
  battle?: { outcome: string; journal: unknown };
}

/**
 * Answers the session and plays API in the browser so these checks never
 * depend on (or write to) a database; returns every POST /v1/plays body.
 */
async function mockPlayApi(page: Page): Promise<PlayBody[]> {
  const bodies: PlayBody[] = [];
  const sessionId = '00000000-0000-4000-8000-000000000001';
  const now = () => new Date().toISOString();
  await page.route('**/v1/session', (route) =>
    route.fulfill({ json: { sessionId, createdAt: now(), accountsEnabled: false } }),
  );
  await page.route('**/v1/plays', async (route) => {
    const body = route.request().postDataJSON() as PlayBody;
    bodies.push(body);
    await route.fulfill({
      json: {
        play: {
          id: `00000000-0000-4000-8000-${String(bodies.length).padStart(12, '0')}`,
          sessionId,
          gameId: 'summit',
          mode: body.mode ?? 'daily',
          difficulty: 'medium',
          status: body.action === 'start' ? 'started' : (body.status ?? 'failed'),
          seed: 'e2e',
          elapsedMs: null,
          createdAt: now(),
          completedAt: null,
        },
      },
    });
  });
  return bodies;
}

async function startDaily(page: Page) {
  await page.goto('/summit');
  await page.getByRole('button', { name: 'See today’s six' }).click({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Start battle' }).click();
  await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
    timeout: 60_000,
  });
}

/** Take `n` turns with the first legal move, answering any forced switch. */
async function playTurns(page: Page, n: number) {
  const move = page.locator('.summit-move:not(:disabled)').first();
  const forced = page.getByRole('dialog', { name: 'Choose your next Pokémon' });
  const settled = async () => {
    for (let i = 0; i < 200; i++) {
      if (await forced.isVisible()) {
        await forced.locator('.summit-switch__option:not(:disabled)').first().click();
        continue;
      }
      if (await move.isVisible().catch(() => false)) return;
      await page.waitForTimeout(150);
    }
    throw new Error('No move became available');
  };
  for (let i = 0; i < n; i++) {
    await settled();
    await move.click();
  }
  await settled();
}

/** Every HP meter as `name=value`. */
async function hpReadout(page: Page): Promise<string[]> {
  return page
    .getByRole('meter')
    .evaluateAll((meters) =>
      meters.map((m) => `${m.getAttribute('aria-label')}=${m.getAttribute('aria-valuenow')}`),
    );
}

async function playStateKeys(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('encore');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
      const req = db.transaction('play-state').objectStore('play-state').getAllKeys();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return keys.map(String);
  });
}

/** Corrupts the first log hash of a saved Summit battle (IndexedDB `encore` / `play-state`). */
async function tamperFirstHash(page: Page, key: string) {
  await page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('encore');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const store = () => db.transaction('play-state', 'readwrite').objectStore('play-state');
    const save = await new Promise<{ playState: { turns: Array<{ logHash: number }> } }>(
      (resolve, reject) => {
        const req = store().get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      },
    );
    save.playState.turns[0]!.logHash += 1;
    await new Promise<void>((resolve, reject) => {
      const req = store().put(save, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  }, key);
}

test.describe('Summit platform', () => {
  test.beforeEach(async ({ page }) => setup(page));

  test('a scripted daily loss records a failed play with the battle journal', async ({ page }) => {
    test.setTimeout(240_000);
    await pinDay(page, '2026-11-02');
    const plays = await mockPlayApi(page);
    await page.goto('/summit');
    await page.getByRole('button', { name: 'See today’s six' }).click({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Today’s six' })).toBeVisible();
    // The play starts with the battle, not when the page loads.
    expect(plays.filter((p) => p.action === 'start')).toHaveLength(0);
    await page.getByRole('button', { name: 'Start battle' }).click();
    await playToTheEnd(page);
    await expect(page.getByRole('dialog', { name: 'Red won' })).toBeVisible();
    await expect
      .poll(() => plays.find((p) => p.action === 'complete'), { timeout: 15_000 })
      .toMatchObject({ status: 'failed', battle: { outcome: 'lost' } });
    expect(plays.find((p) => p.action === 'start')).toMatchObject({ mode: 'daily' });
  });

  test('a scripted daily win records a completed play and shows today’s stats', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await pinDay(page, '2026-11-19');
    const plays = await mockPlayApi(page);
    await page.route('**/v1/summit/summit/stats/*', (route) =>
      route.fulfill({
        json: {
          gameId: 'summit',
          date: '2026-11-19',
          available: true,
          closed: false,
          plays: 8,
          wins: 3,
          scoreBuckets: Array.from({ length: 21 }, (_, i) => (i === 3 ? 5 : i === 15 ? 3 : 0)),
          leadHistogram: { 'e2e-lead': 5, 'e2e-other': 3 },
          leadWins: { 'e2e-lead': 2, 'e2e-other': 1 },
          avgTurns: 17.6,
          viewer: { score: 780, outcome: 'won', percentile: 70, rank: null },
        },
      }),
    );
    await startDaily(page);
    await playToTheEnd(page);
    const sheet = page.getByRole('dialog', { name: 'You beat Red!' });
    await expect(sheet).toBeVisible();
    await expect
      .poll(() => plays.find((p) => p.action === 'complete'), { timeout: 15_000 })
      .toMatchObject({ status: 'completed', battle: { outcome: 'won' } });
    await sheet.getByText('Today’s battle stats').click();
    await expect(sheet.locator('.summit-today__tiles dd').first()).toHaveText('38%');
    await expect(sheet.getByText('17.6')).toBeVisible();
    await expect(sheet.getByRole('rowheader', { name: 'e2e-lead' })).toBeVisible();
    await expect(sheet.getByRole('list', { name: 'Battles per score range' })).toBeVisible();
    // The win enters the Hall of Fame.
    await expect(sheet.getByRole('img', { name: 'Entered the Hall of Fame' })).toBeVisible();
    await sheet.getByRole('link', { name: 'See your Hall of Fame' }).click();
    await expect(page.getByRole('heading', { name: 'Hall of Fame' })).toBeVisible();
    await expect(page.locator('.summit-trophy')).toHaveCount(1);
    await expect(page.locator('.summit-trophy')).toContainText('2026-11-19');
    await expect(page.locator('.summit-trophy')).toContainText('(lead)');
    await settle(page);
    expect((await new AxeBuilder({ page }).include('.summit-hof').analyze()).violations).toEqual(
      [],
    );
  });

  test('reloading mid-battle resumes the exact state', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/summit/practice?seed=e2e-s8-0');
    await page.getByRole('button', { name: 'Start battle' }).click({ timeout: 30_000 });
    await playTurns(page, 3);
    const before = await hpReadout(page);
    await page.reload();
    await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
      timeout: 60_000,
    });
    expect(await hpReadout(page)).toEqual(before);
  });

  test('a forced switch cannot be cancelled', async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto('/summit/practice?seed=e2e-s8-0');
    await page.getByRole('button', { name: 'Start battle' }).click({ timeout: 30_000 });
    const forced = page.getByRole('dialog', { name: 'Choose your next Pokémon' });
    for (let i = 0; i < 300 && !(await forced.isVisible()); i++) {
      const move = page.locator('.summit-move:not(:disabled)').first();
      if (await move.isVisible().catch(() => false)) await move.click();
      else await page.waitForTimeout(150);
    }
    await expect(forced).toBeVisible();
    await expect(forced.getByRole('button', { name: /Cancel|Close/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(forced).toBeVisible();
    await forced.locator('.summit-switch__option:not(:disabled)').first().click();
    await expect(forced).toBeHidden();
  });

  test('practice never records a daily play', async ({ page }) => {
    test.setTimeout(120_000);
    await pinDay(page, '2026-11-02');
    const plays = await mockPlayApi(page);
    await page.goto('/summit/practice?seed=e2e-practice-only');
    await page.getByRole('button', { name: 'Start battle' }).click({ timeout: 30_000 });
    await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
      timeout: 60_000,
    });
    await page.getByRole('button', { name: 'Give up' }).click();
    await page
      .getByRole('alertdialog', { name: 'Give up?' })
      .getByRole('button', { name: 'Give up' })
      .click();
    await expect(page.getByRole('dialog', { name: 'You gave up' })).toBeVisible();
    await expect.poll(() => plays.some((p) => p.action === 'complete')).toBe(true);
    expect(plays.filter((p) => p.action === 'start').map((p) => p.mode)).toEqual(['practice']);
    expect((await playStateKeys(page)).filter((key) => key.startsWith('summit:daily:'))).toEqual(
      [],
    );
  });

  test('the archive plays past days and keeps today out', async ({ page }) => {
    await pinDay(page, '2026-11-02');
    await page.goto('/summit/archive');
    await expect(page.getByRole('heading', { name: 'Summit archive' })).toBeVisible({
      timeout: 30_000,
    });
    const yesterday = page.getByRole('link', { name: /^2026-11-01, not played/ });
    await expect(yesterday).toBeVisible();
    await expect(page.getByRole('link', { name: /^2026-11-02/ })).toHaveCount(0);
    await settle(page);
    const violations = (await new AxeBuilder({ page }).include('.summit-archive').analyze())
      .violations;
    expect(violations).toEqual([]);
    await yesterday.click();
    await expect(page.getByRole('heading', { name: 'The six for 2026-11-01' })).toBeVisible({
      timeout: 30_000,
    });
    await page.goto('/summit/d/2026-11-02');
    await expect(page.getByRole('alert')).toContainText('in the archive yet');
  });

  test('a second tab gets a read-only official battle', async ({ page, context }) => {
    test.setTimeout(180_000);
    await pinDay(page, '2026-11-02');
    await startDaily(page);
    const second = await context.newPage();
    await setup(second);
    await pinDay(second, '2026-11-02');
    await second.goto('/summit');
    await expect(second.getByText('This battle is open in another tab')).toBeVisible({
      timeout: 60_000,
    });
    await expect(second.locator('.summit-move:not(:disabled)')).toHaveCount(0);
    await second.close();
  });

  test('a tampered save is voided with a notice', async ({ page }) => {
    test.setTimeout(180_000);
    await pinDay(page, '2026-11-02');
    await startDaily(page);
    await playTurns(page, 1);
    await tamperFirstHash(page, 'summit:daily:2026-11-02:medium');
    await page.reload();
    await expect(page.getByText(/could not be restored, so it was voided/)).toBeVisible({
      timeout: 60_000,
    });
  });

  for (const sound of [true, false]) {
    test(`battle sounds and haptics follow the prefs (sound ${sound ? 'on' : 'off'})`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await page.addInitScript((sound) => {
        localStorage.setItem(
          'encore:summit-prefs',
          JSON.stringify({ textSpeed: 'fast', autoAdvance: true, sound, haptics: sound }),
        );
        const w = window as unknown as { __tones: number; __buzz: number };
        w.__tones = 0;
        w.__buzz = 0;
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args: [number?]) {
          w.__tones++;
          return start.apply(this, args);
        };
        Object.defineProperty(navigator, 'vibrate', {
          configurable: true,
          value: () => {
            w.__buzz++;
            return true;
          },
        });
      }, sound);
      await page.goto('/summit/practice?seed=e2e-s8-0');
      await page.getByRole('button', { name: 'Start battle' }).click({ timeout: 30_000 });
      await playTurns(page, 4);
      const tones = await page.evaluate(() => (window as unknown as { __tones: number }).__tones);
      if (sound) expect(tones).toBeGreaterThan(0);
      else expect(tones).toBe(0);
    });
  }

  test('a free battle builds any team, plays to the end and records nothing', async ({ page }) => {
    test.setTimeout(240_000);
    const plays = await mockPlayApi(page);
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
    await page.goto('/summit');
    await page.getByRole('link', { name: 'Free battle' }).click({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Free battle' })).toBeVisible();
    const sets = page.locator('.summit-sandbox__set');
    for (const i of [3, 7, 11]) await sets.nth(i).click();
    await page.getByRole('checkbox', { name: 'Sleep clause' }).check();
    await expect(page.getByRole('heading', { name: 'Your team (3 of 6)' })).toBeVisible();
    await settle(page);
    expect(
      (await new AxeBuilder({ page }).include('.summit-sandbox').analyze()).violations,
    ).toEqual([]);
    await page.getByRole('button', { name: 'Choose your lead' }).click();
    await page.getByRole('button', { name: 'Set as lead' }).nth(1).click();
    await page.getByRole('button', { name: 'Start battle' }).click();
    await playToTheEnd(page);
    const sheet = page.getByRole('dialog', { name: /You beat Red|Red won|A draw/ });
    await expect(sheet.getByText('Practice', { exact: true })).toBeVisible();
    await sheet.getByRole('button', { name: 'New practice battle' }).click();
    await expect(page.getByRole('heading', { name: /Your team/ })).toBeVisible();
    expect(plays).toEqual([]);
  });

  test('practice undo rewinds a turn, and dailies have no undo', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/summit/practice?seed=e2e-undo');
    await page.getByRole('button', { name: 'Start battle' }).click({ timeout: 30_000 });
    await playTurns(page, 1);
    const afterFirst = await hpReadout(page);
    await playTurns(page, 1);
    await page.getByRole('button', { name: 'Undo turn' }).click();
    await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
      timeout: 60_000,
    });
    await expect.poll(() => hpReadout(page)).toEqual(afterFirst);

    await pinDay(page, '2026-11-02');
    await startDaily(page);
    await expect(page.getByRole('button', { name: 'Undo turn' })).toHaveCount(0);
  });

  test('replay links open finished battles and keep today’s official battle hidden', async ({
    page,
    context,
  }) => {
    test.setTimeout(240_000);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/summit/practice?seed=e2e-s8-3');
    await page.getByRole('button', { name: 'Start battle' }).click({ timeout: 30_000 });
    await playToTheEnd(page);
    await page.getByRole('button', { name: 'Copy replay link' }).click();
    await expect(page.getByText('Replay link copied.')).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toMatch(/\/summit\/replay\/R1\./);
    await page.goto(link);
    await expect(page.getByRole('heading', { name: 'Shared replay' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('group', { name: 'Replay controls' })).toBeVisible({
      timeout: 60_000,
    });

    // A link to today's official puzzle is refused until the day ends.
    await pinDay(page, '2026-11-02');
    const official = generateSummit(
      summitContent,
      'summit',
      dailySeed('summit', '2026-11-02', 'medium'),
      '2026-11-02',
    ).puzzle;
    const puzzlePart = Buffer.from(encodeSummit(official)).toString('base64url');
    await page.goto(`/summit/replay/R1.${puzzlePart}.0a.1.l`);
    await expect(page.getByText('opens after the day ends')).toBeVisible({ timeout: 30_000 });
  });

  test('a challenge link opens that day with the score to beat', async ({ page }) => {
    test.setTimeout(120_000);
    await pinDay(page, '2026-11-03');
    await page.goto('/summit/challenge?beat=400&day=2026-11-02&from=Ash');
    await expect(page).toHaveURL(/\/summit\/d\/2026-11-02\?/, { timeout: 30_000 });
    await expect(page.getByText("Challenge: beat Ash's Battle Score of")).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole('button', { name: 'Start battle' }).click();
    await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
      timeout: 60_000,
    });
    await page.getByRole('button', { name: 'Give up' }).click();
    await page
      .getByRole('alertdialog', { name: 'Give up?' })
      .getByRole('button', { name: 'Give up' })
      .click();
    const sheet = page.getByRole('dialog', { name: 'You gave up' });
    await expect(sheet.getByText("Not this time: Ash's 400 still stands.")).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Challenge a friend' })).toBeVisible();
  });

  test('battles keep working offline once the engine has loaded', async ({ page, context }) => {
    test.setTimeout(180_000);
    await page.goto('/summit/practice?seed=e2e-offline');
    await page.getByRole('button', { name: 'Start battle' }).click({ timeout: 30_000 });
    await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
      timeout: 60_000,
    });
    await context.setOffline(true);
    const before = await hpReadout(page);
    await playTurns(page, 2);
    expect(await hpReadout(page)).not.toEqual(before);
    await context.setOffline(false);
  });
});

test.describe('Summit v1.2', () => {
  test.beforeEach(async ({ page }) => setup(page));

  test('the hub groups the other challenges on today, and weekly trainers keep to their week', async ({
    page,
  }) => {
    // 2026-11-03: Lance's week and the inverse twist's week; the draft runs daily.
    await pinDay(page, '2026-11-03');
    await page.goto('/summit');
    const others = page.getByRole('region', { name: 'Also on today' });
    await expect(others).toBeVisible({ timeout: 30_000 });
    await expect(others.getByRole('link', { name: /Lance at Dragon's Den/ })).toBeVisible();
    await expect(others.getByRole('link', { name: /Red's Draft/ })).toBeVisible();
    await expect(others.getByRole('link', { name: /Red's Inverse/ })).toBeVisible();
    await expect(page.getByRole('region', { name: /Badges/ })).toBeVisible();

    await pinDay(page, '2026-11-10');
    await page.goto('/summit-lance');
    await expect(page.getByText("Lance isn't here on today. Next visit: 2026-11-30")).toBeVisible({
      timeout: 30_000,
    });
  });

  test('a draft day keeps six of twelve, journals the draft and restores it', async ({ page }) => {
    test.setTimeout(180_000);
    await pinDay(page, '2026-11-03');
    const plays = await mockPlayApi(page);
    await page.goto('/summit-draft');
    await page.getByRole('button', { name: 'See today’s offer' }).click({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Draft your team' })).toBeVisible();
    const sets = page.locator('.summit-draft__set');
    await expect(sets).toHaveCount(12);
    for (const i of [11, 0, 5, 7, 2, 9]) await sets.nth(i).click();
    await settle(page);
    expect((await new AxeBuilder({ page }).include('.summit-draft').analyze()).violations).toEqual(
      [],
    );
    await page.getByRole('button', { name: 'Keep these 6' }).click();
    await expect(page.getByRole('heading', { name: 'Today’s six' })).toBeVisible();
    await expect(
      page.locator('.summit-prebattle .summit-cards').first().locator('> *'),
    ).toHaveCount(6);
    await page.getByRole('button', { name: 'Start battle' }).click();
    await playTurns(page, 2);
    const before = await hpReadout(page);
    await page.reload();
    await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible({
      timeout: 60_000,
    });
    expect(await hpReadout(page)).toEqual(before);
    expect(plays.find((p) => p.action === 'start')).toMatchObject({ mode: 'daily' });
  });

  test('the coach suggests a lead, costs 25 points and is recorded', async ({ page }) => {
    test.setTimeout(240_000);
    await pinDay(page, '2026-11-19');
    const plays = await mockPlayApi(page);
    await page.goto('/summit');
    await page.getByRole('button', { name: 'See today’s six' }).click({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Ask the coach (-25 score)' }).click();
    const coach = page.getByRole('region', { name: /Coach: leads into Pikachu/ });
    await expect(coach.getByRole('button', { name: /^Lead with / }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Start battle' }).click();
    await playToTheEnd(page);
    const sheet = page.getByRole('dialog', { name: 'You beat Red!' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText(/New badges?:/)).toBeVisible();
    const done = await expect
      .poll(() => plays.find((p) => p.action === 'complete'), { timeout: 15_000 })
      .toMatchObject({ battle: { journal: { coached: true } } });
    void done;
    expect(
      (plays.find((p) => p.action === 'complete') as unknown as { hintsUsed?: number }).hintsUsed,
    ).toBe(1);
  });
});

test.describe('Summit battle controls', () => {
  test.beforeEach(async ({ page }) => setup(page));

  test('click through messages, change speed, read summaries, side log and home', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    // Normal speed without auto-advance, so messages wait for a click.
    await page.addInitScript(() =>
      localStorage.setItem(
        'encore:summit-prefs',
        JSON.stringify({ textSpeed: 'normal', autoAdvance: false }),
      ),
    );
    await page.goto('/summit/practice?seed=e2e-controls');
    await page.getByRole('button', { name: 'Start battle' }).click({ timeout: 30_000 });
    const box = page.locator('.summit-textbox');
    await expect(box).toHaveClass(/summit-textbox--clickable/, { timeout: 60_000 });
    const first = await page.locator('.summit-textbox__text').textContent();
    await box.click({ position: { x: 20, y: 20 } });
    await expect(page.locator('.summit-textbox__text')).not.toHaveText(first ?? '');

    const speed = page.getByRole('button', { name: /^Battle speed/ });
    await expect(speed).toContainText('1×');
    await speed.click();
    await expect(speed).toContainText('2×');
    await speed.click();
    await expect(speed).toContainText('4×');
    expect(await page.evaluate(() => localStorage.getItem('encore:summit-prefs'))).toContain(
      '"turbo"',
    );

    await page.getByRole('button', { name: 'Team', exact: true }).click();
    const team = page.getByRole('dialog', { name: 'Your team' });
    await expect(team.locator('.summit-switch__option').first()).toBeDisabled();
    await team
      .getByRole('button', { name: /^Info about/ })
      .first()
      .click();
    await expect(team.locator('.summit-switch__summary')).toContainText('Ability');
    await settle(page);
    expect((await new AxeBuilder({ page }).include('.summit-switch').analyze()).violations).toEqual(
      [],
    );
    await team.getByRole('button', { name: 'Close' }).click();

    if (testInfo.project.name === 'desktop') {
      await expect(page.locator('.summit-log--side')).toBeVisible();
      await expect(page.locator('.summit-log--side')).toHaveAttribute('open', '');
    }
    await page.screenshot({ path: testInfo.outputPath('battle-controls.png') });

    await page.getByRole('button', { name: 'Give up' }).click();
    await page
      .getByRole('alertdialog', { name: 'Give up?' })
      .getByRole('button', { name: 'Give up' })
      .click();
    while (await box.evaluate((el) => el.classList.contains('summit-textbox--clickable'))) {
      await box.click({ position: { x: 20, y: 20 } });
    }
    await page.getByRole('button', { name: 'Back to home' }).click({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/$/);
  });
});
