import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const sessionId = '00000000-0000-4000-8000-000000000001';
const playId = '00000000-0000-4000-8000-000000000002';
const url = '/kinship/practice?token=kinship-cat-v1-easy-0000&difficulty=easy';

async function offlinePlatform(page: Page) {
  await page.route('**/api/auth/get-session', (route) =>
    route.fulfill({ json: { session: null, user: null } }),
  );
  await page.route('**/v1/analytics/ingest', (route) => route.fulfill({ status: 204 }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/v1/billing/entitlement', (route) =>
    route.fulfill({
      json: { billingEnabled: false, entitled: false, plan: 'free', status: 'none' },
    }),
  );
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: { accountsEnabled: false, user: null, isBetaTester: false, betaFlags: [] },
    }),
  );
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: { sessionId, accountsEnabled: false, createdAt: '2026-10-09T00:00:00.000Z' },
    }),
  );
  await page.route('**/v1/stats/**', (route) =>
    route.fulfill({
      json: {
        gameId: 'kinship',
        plays: 0,
        wins: 0,
        winRate: 0,
        bestTimeMs: null,
        currentStreak: 0,
        maxStreak: 0,
      },
    }),
  );
  await page.route('**/v1/plays', (route) => {
    const body = route.request().postDataJSON();
    return route.fulfill({
      json: {
        play: {
          id: playId,
          sessionId,
          gameId: 'kinship',
          mode: 'practice',
          difficulty: 'easy',
          status: body.status ?? 'started',
          seed: 'kinship:practice:kinship-cat-v1-easy-0000',
          elapsedMs: body.elapsedMs ?? null,
          createdAt: '2026-10-09T00:00:00.000Z',
          completedAt: body.status ? '2026-10-09T00:01:00.000Z' : null,
        },
      },
    });
  });
}
async function openBoard(page: Page) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('combobox', { name: 'Animal name' })).toBeVisible({
    timeout: 60_000,
  });
}
async function submit(page: Page, name: string) {
  await page.getByRole('combobox', { name: 'Animal name' }).fill(name);
  await page.getByRole('combobox', { name: 'Animal name' }).press('Enter');
}

test.describe('Kinship', () => {
  test.setTimeout(90_000);
  test.beforeEach(async ({ page }) => {
    await offlinePlatform(page);
  });

  test('public daily, archive and home access', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Animal guess', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Kinship', exact: true })).toBeVisible();
    await page.goto('/kinship', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('combobox', { name: 'Animal name' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText('This game is in closed beta.')).toHaveCount(0);
    await page.goto('/kinship/d/2026-10-08', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('combobox', { name: 'Animal name' })).toBeVisible({
      timeout: 60_000,
    });
  });

  test('keyboard search, taxonomy feedback, duplicate rejection and a win', async ({ page }) => {
    await openBoard(page);
    await submit(page, 'Panthera tigris');
    await expect(page.locator('.kinship-feedback')).toContainText('shares genus Panthera');
    await submit(page, 'Tiger');
    await expect(page.locator('.kinship-feedback')).toContainText('already guessed');
    await expect(page.locator('.kinship-clue')).toContainText('19 guesses left');
    await page.getByRole('button', { name: 'Table', exact: true }).click();
    await expect(page.getByRole('row', { name: /1 Tiger Panthera/ })).toBeVisible();
    await submit(page, 'unknown animal');
    await expect(page.locator('.kinship-feedback')).toContainText('Choose a species');
    await submit(page, 'Lion');
    await expect(page.getByRole('dialog', { name: 'Puzzle solved' })).toBeVisible();
    await expect(page.getByText('2/20', { exact: false })).toBeVisible();
  });

  test('pointer selection uses the full suggestion width', async ({ page }) => {
    await openBoard(page);
    await page.getByRole('combobox', { name: 'Animal name' }).fill('Panthera tig');
    const option = page.getByRole('option', { name: /Tiger/ });
    const box = await option.boundingBox();
    expect(box).not.toBeNull();
    await option.click({ position: { x: box!.width - 8, y: 8 } });
    await expect(page.getByRole('combobox', { name: 'Animal name' })).toHaveValue('Tiger');
    await page.getByRole('button', { name: 'Guess', exact: true }).click();
    await expect(page.locator('.kinship-feedback')).toContainText('shares genus');
  });

  test('hints persist, give up records a loss and results reopen after reload', async ({
    page,
  }) => {
    await openBoard(page);
    await page.getByRole('button', { name: 'Hint', exact: true }).click();
    await expect(page.locator('.kinship-clue')).toContainText('Chordata');
    await expect(page.locator('.kinship-clue')).toContainText('1 hint');
    await submit(page, 'Human');
    await page.getByRole('button', { name: 'Give up', exact: true }).click();
    const completed = page.waitForRequest(
      (request) =>
        request.url().endsWith('/v1/plays') && request.postDataJSON()?.action === 'complete',
    );
    await page.getByRole('button', { name: 'Reveal and finish', exact: true }).click();
    const body = (await completed).postDataJSON();
    expect(body.status).toBe('failed');
    expect(body.moves).toBe(1);
    expect(body.hintsUsed).toBe(1);
    await expect(page.getByRole('dialog', { name: 'Puzzle failed' })).toBeVisible();
    await expect(page.getByText('Answer: Lion', { exact: false })).toBeVisible();
    // Wait for the actual save, rather than sleeping before a reload.
    await expect
      .poll(async () =>
        page.evaluate(async () => {
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open('encore', 2);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
          const saved = await new Promise<
            | { value?: { playState?: { status?: string } }; playState?: { status?: string } }
            | undefined
          >((resolve) => {
            const request = db
              .transaction('play-state')
              .objectStore('play-state')
              .get('kinship:practice:kinship-cat-v1-easy-0000');
            request.onsuccess = () => resolve(request.result);
          });
          db.close();
          return saved?.value?.playState?.status ?? saved?.playState?.status;
        }),
      )
      .toBe('lost');
    await page.reload();
    await expect(page.getByRole('dialog', { name: 'Puzzle failed' })).toBeVisible({
      timeout: 60_000,
    });
  });

  test('no hidden answer ancestry leaks and the search/tree are accessible', async ({ page }) => {
    await openBoard(page);
    await expect(page.locator('.kinship-tree')).not.toContainText('Felidae');
    await submit(page, 'Common frog');
    await expect(page.locator('.kinship-tree')).not.toContainText('Mammalia');
    await expect(page.locator('.kinship-tree')).not.toContainText('Lion');
    await page.getByRole('combobox', { name: 'Animal name' }).fill('rhino');
    await expect(page.locator('.kinship-suggestions').getByRole('option')).toHaveCount(2);
    const results = await new AxeBuilder({ page }).analyze();
    await page.screenshot({ path: test.info().outputPath('kinship-board.png'), fullPage: true });
    expect(results.violations).toEqual([]);
  });

  test('expanded species load, give feedback and restore without library requests', async ({
    page,
  }) => {
    await openBoard(page);
    const input = page.getByRole('combobox', { name: 'Animal name' });
    await input.fill('Abacetus aeneocordatus');
    const option = page.getByRole('option', { name: /Abacetus aeneocordatus/ });
    await expect(option).toBeVisible({ timeout: 30000 });
    await option.click();
    await input.press('Enter');
    await expect(page.locator('.kinship-feedback')).toContainText('shares kingdom Animalia');
    await expect(page.locator('.kinship-tree')).toContainText('Abacetus aeneocordatus');
    // A terminal save waits for persistence using the same result flow as other rounds.
    await page.getByRole('button', { name: 'Give up', exact: true }).click();
    await page.getByRole('button', { name: 'Reveal and finish', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Puzzle failed' })).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const db = await new Promise<IDBDatabase>((resolve) => {
            const request = indexedDB.open('encore', 2);
            request.onsuccess = () => resolve(request.result);
          });
          const status = await new Promise<string | undefined>((resolve) => {
            const request = db
              .transaction('play-state')
              .objectStore('play-state')
              .get('kinship:practice:kinship-cat-v1-easy-0000');
            request.onsuccess = () =>
              resolve(
                request.result?.value?.playState?.status ?? request.result?.playState?.status,
              );
          });
          db.close();
          return status;
        }),
      )
      .toBe('lost');
    await page.route('**/catalogues/kinship-library/**', (route) => route.abort());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('dialog', { name: 'Puzzle failed' })).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.locator('.kinship-tree')).toContainText('Abacetus aeneocordatus');
  });
  test('tree zoom, keyboard and drag pan keep feedback intact', async ({ page }) => {
    await openBoard(page);
    await submit(page, 'Common frog');
    await submit(page, 'Tiger');
    const world = page.locator('.kinship-tree__world');
    const initial = await world.getAttribute('style');
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(world).not.toHaveAttribute('style', initial!);
    const zoomed = await world.getAttribute('style');
    const canvas = page.locator('.kinship-tree__viewport');
    await canvas.focus();
    await canvas.press('ArrowLeft');
    await expect(world).not.toHaveAttribute('style', zoomed!);
    const beforeDrag = await world.getAttribute('style');
    const box = await canvas.boundingBox();
    await page.mouse.move(box!.x + 25, box!.y + 40);
    await page.mouse.down();
    await page.mouse.move(box!.x + 90, box!.y + 60, { steps: 5 });
    await page.mouse.up();
    await expect(world).not.toHaveAttribute('style', beforeDrag!);
    await page.getByRole('button', { name: 'Fit tree', exact: true }).click();
    await expect(page.locator('.kinship-clue')).toContainText('18 guesses left');
    await expect(page.locator('.kinship-tree')).not.toContainText('Lion');
  });
  test('library failure preserves familiar guesses and consumes no turns', async ({ page }) => {
    await page.route('**/catalogues/kinship-library/**', (route) =>
      route.fulfill({ body: 'corrupt shard', contentType: 'application/octet-stream' }),
    );
    await openBoard(page);
    await page.getByRole('combobox', { name: 'Animal name' }).fill('Abacetus');
    await expect(page.getByRole('button', { name: 'Retry search', exact: true })).toBeVisible();
    await expect(page.locator('.kinship-clue')).toContainText('20 guesses left');
    await submit(page, 'Tiger');
    await expect(page.locator('.kinship-clue')).toContainText('19 guesses left');
  });
  test('catalogue Next follows the frozen species order', async ({ page }) => {
    await openBoard(page);
    await submit(page, 'Lion');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL(/token=kinship-cat-v1-easy-0001/);
    await expect(page.getByRole('combobox', { name: 'Animal name' })).toBeVisible({
      timeout: 60_000,
    });
    await submit(page, 'Tiger');
    await expect(page.getByRole('dialog', { name: 'Puzzle solved' })).toBeVisible();
  });
  test('random practice Next stays outside the curated catalogue', async ({ page }) => {
    await page.goto('/kinship/practice?token=free-round&difficulty=medium', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByRole('combobox', { name: 'Animal name' })).toBeVisible();
    await page.getByRole('button', { name: 'Give up', exact: true }).click();
    await page.getByRole('button', { name: 'Reveal and finish', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL(/token=[a-f0-9-]+&difficulty=medium/);
    await expect(page.getByRole('combobox', { name: 'Animal name' })).toBeVisible();
    await expect(page.locator('.kinship-clue')).toContainText('20 guesses left');
  });
  test('difficulty links preserve the selection and leave curated rounds safely', async ({
    page,
  }) => {
    await openBoard(page);
    await page.getByLabel('Difficulty', { exact: true }).selectOption('hard');
    await expect(page).toHaveURL(/\/kinship\/practice\?difficulty=hard/);
    await expect(page.getByRole('combobox', { name: 'Animal name' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator('.kinship-clue')).toContainText('20 guesses left');
    await page.goto('/kinship?difficulty=medium', { waitUntil: 'domcontentloaded' });
    await expect(page.getByLabel('Difficulty', { exact: true })).toHaveValue('medium');
    await page.getByLabel('Difficulty', { exact: true }).selectOption('hard');
    await expect(page).toHaveURL(/difficulty=hard/);
  });
});
