import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

test.beforeEach(async ({ page }) => {
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        sessionId: '11111111-1111-4111-8111-111111111111',
        createdAt: '2026-10-15T00:00:00.000Z',
        accountsEnabled: false,
      },
    }),
  );
  await page.route('**/v1/analytics/ingest', (route) => route.fulfill({ status: 204 }));
  await page.addInitScript(() => localStorage.setItem('encore_analytics_notice_dismissed', '1'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('battle catalogue combines trainer, generation and challenge filters', async ({ page }) => {
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: { accountsEnabled: false, isBetaTester: true, betaFlags: ['catalog.summit'] },
    }),
  );
  await page.goto('/summit/battles');
  await expect(page.getByRole('heading', { name: 'Battle catalogue' })).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).include('.battle-catalogue').analyze()).violations,
  ).toEqual([]);
  await page.getByLabel('Find a battle').fill('Cynthia');
  await expect(page.locator('.home-battle-card')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Practice', exact: true })).toHaveAttribute(
    'href',
    '/summit-sinnoh/practice',
  );
  await page.getByRole('combobox', { name: 'Generation', exact: true }).selectOption('gen9');
  await expect(page.getByText('No battles match these filters.', { exact: false })).toBeVisible();
  await page.getByLabel('Find a battle').fill('');
  await expect(page.locator('.home-battle-card')).toHaveCount(5);
  await page.getByRole('combobox', { name: 'Trainer region', exact: true }).selectOption('Galar');
  await expect(page.locator('.home-battle-card')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Practice', exact: true })).toHaveAttribute(
    'href',
    '/summit-leon/practice',
  );
  await page.getByRole('combobox', { name: 'Trainer region', exact: true }).selectOption('all');
  await page.getByRole('combobox', { name: 'Generation', exact: true }).selectOption('gen3');
  await page.getByRole('combobox', { name: 'Challenge type', exact: true }).selectOption('draft');
  await expect(page.locator('.home-battle-card')).toHaveCount(2);
});

test('Paldea practice loads the modern roster and starts a battle', async ({ page }) => {
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: { accountsEnabled: false, isBetaTester: true, betaFlags: ['catalog.summit'] },
    }),
  );
  await page.route('**/v1/billing/entitlement', (route) =>
    route.fulfill({ json: { billingEnabled: false, entitled: false } }),
  );
  await page.addInitScript(() =>
    localStorage.setItem(
      'encore:summit-prefs',
      JSON.stringify({ textSpeed: 'fast', autoAdvance: true }),
    ),
  );
  await page.goto('/summit-nemona/practice?seed=world-tour-browser');
  await expect(page.getByRole('heading', { name: 'Your practice six' })).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByText("Nemona's team", { exact: true })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.summit-board').analyze()).violations).toEqual(
    [],
  );
  const broken = await page
    .locator('.summit-board img')
    .evaluateAll(
      (images) =>
        images.filter(
          (image) =>
            (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth === 0,
        ).length,
    );
  expect(broken).toBe(0);
  await page.getByRole('button', { name: 'Start battle', exact: true }).click();
  await expect(page.locator('.summit-move:not(:disabled)').first()).toBeVisible();
});

test('staff can save, reload and submit a shared pool draft', async ({ page }) => {
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: {
        accountsEnabled: true,
        user: {
          id: 'staff',
          name: 'Staff',
          email: 'staff@example.test',
          emailVerified: true,
          role: 'admin',
        },
      },
    }),
  );
  await page.route('**/v1/admin/summit/calendar**', (route) =>
    route.fulfill({ json: { days: [] } }),
  );
  const source = readFileSync(
    new URL('../packages/game-summit/content/pools/gen3-classic.txt', import.meta.url),
    'utf8',
  ).replace('version: 1', 'version: 2');
  let draft = {
    id: '11111111-1111-4111-8111-111111111111',
    poolId: 'gen3-classic',
    poolVersion: 2,
    ruleset: 'gen3',
    setCount: 36,
    source,
    note: 'More variety',
    status: 'draft',
    createdAt: '2026-10-15T00:00:00.000Z',
    submittedAt: null as string | null,
  };
  await page.route('**/v1/admin/summit/pool-drafts**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/submit')) {
      draft = { ...draft, status: 'review', submittedAt: '2026-10-15T01:00:00.000Z' };
      await route.fulfill({ json: { draft } });
    } else if (url.pathname.endsWith(draft.id)) await route.fulfill({ json: { draft } });
    else if (route.request().method() === 'POST') {
      expect(route.request().postDataJSON()).toEqual({ source, note: 'More variety' });
      await route.fulfill({ status: 201, json: { draft } });
    } else {
      await route.fulfill({ json: { drafts: [{ ...draft, source: undefined }] } });
    }
  });
  await page.goto('/admin/summit');
  await page.getByText('Add Pokémon to a rotation draft', { exact: true }).click();
  await page.getByLabel('Pool draft', { exact: true }).fill(source);
  await page.getByLabel('Notes for staff', { exact: true }).fill('More variety');
  await page.getByRole('button', { name: 'Save shared draft', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Draft saved for all staff');
  await page.getByRole('button', { name: 'Load shared drafts', exact: true }).click();
  await page.getByLabel('Pool draft', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Load source', exact: true }).click();
  await expect(page.getByLabel('Pool draft', { exact: true })).toHaveValue(source);
  await page.getByRole('button', { name: 'Submit for content review', exact: true }).click();
  await expect(page.getByText('Awaiting content review', { exact: false })).toBeVisible();
});

test('battle catalogue keeps the existing beta gate', async ({ page }) => {
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: { accountsEnabled: false, isBetaTester: false, betaFlags: [] },
    }),
  );
  await page.goto('/summit/battles');
  await expect(page.getByText('This game is in closed beta.')).toBeVisible();
  await expect(page.locator('.home-battle-card')).toHaveCount(0);
});

test('move details can be collapsed without hiding move choices', async ({ page }) => {
  await page.goto('/summit/dev/fixtures?fixture=battle-start&skin=encore');
  const details = page.locator('.summit-battle__controls details');
  await expect(details.locator('.summit-moveinfo')).toBeVisible();
  await details.locator('summary').click();
  await expect(details.locator('.summit-moveinfo')).toBeHidden();
  await expect(page.getByRole('button', { name: /Drill Peck/ })).toBeVisible();
  await details.locator('summary').click();
  await expect(details.locator('.summit-moveinfo')).toBeVisible();
});

test('local battle music loads under the production media policy', async ({ page }) => {
  const headers = readFileSync(new URL('../apps/web/public/_headers', import.meta.url), 'utf8');
  const mediaPolicy = headers.match(/media-src [^;]+/)?.[0] ?? '';
  expect(mediaPolicy).toBe("media-src 'self' blob:");
  await page.route('**/summit/battles', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': mediaPolicy },
    });
  });
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: { accountsEnabled: false, isBetaTester: true, betaFlags: ['catalog.summit'] },
    }),
  );
  await page.goto('/summit/battles');
  await page.locator('.battle-music > summary').click();
  // One second of silent PCM, generated here rather than shipping a soundtrack fixture.
  const wav = Buffer.alloc(16044);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(16036, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(16000, 40);
  await page
    .locator('.battle-music input')
    .setInputFiles({ name: 'battle.wav', mimeType: 'audio/wav', buffer: wav });
  const audio = page.locator('.battle-music audio');
  await expect
    .poll(() => audio.evaluate((element: HTMLAudioElement) => element.readyState))
    .toBeGreaterThan(0);
  expect(await audio.evaluate((element: HTMLAudioElement) => element.error)).toBeNull();
  expect(await audio.evaluate((element: HTMLAudioElement) => element.duration)).toBe(1);
});
