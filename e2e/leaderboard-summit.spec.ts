import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page, type Route } from '@playwright/test';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { dailySeed } from '@encore/engine-core';
import { battleSetup, generateSummit, summitContent, encodeSummit } from '@encore/game-summit';

const TODAY = '2026-11-03';
const PAST = '2026-11-02';
const ASH = '11111111-1111-4111-8111-111111111111';
const MISTY = '33333333-3333-4333-8333-333333333333';
const PLAY = '44444444-4444-4444-8444-444444444444';

/** A real journal for the 2026-11-02 daily: first legal option every turn (a loss). */
function realJournal() {
  const { puzzle } = generateSummit(
    summitContent,
    'summit',
    dailySeed('summit', PAST, 'medium'),
    PAST,
  );
  const runtime = new BattleRuntime(battleSetup(puzzle, 0));
  let state = runtime.initial().state;
  const actions: Array<{ type: 'move' | 'switch'; idx: number }> = [];
  const hashes: number[] = [];
  while (state.outcome === 'playing' && actions.length < 200) {
    const move = state.moves.findIndex((m) => !m.disabled);
    const action =
      state.needSwitch || move < 0
        ? { type: 'switch' as const, idx: Math.min(...state.switches) }
        : { type: 'move' as const, idx: move };
    const result = runtime.choose(action);
    actions.push(action);
    hashes.push(result.record!.logHash);
    state = result.state;
  }
  runtime.destroy();
  return {
    v: 1,
    puzzle: encodeSummit(puzzle),
    lead: 0,
    started: true,
    actions,
    hashes,
    outcome: state.outcome === 'won' ? 'won' : state.outcome === 'tie' ? 'draw' : 'lost',
    forfeited: false,
  };
}

const dailyEntries = [
  {
    rank: 1,
    userId: MISTY,
    displayName: 'Misty',
    score: 736,
    turns: 19,
    left: 3,
    hpPermille: 410,
    redKos: 6,
    outcome: 'won',
    playId: PLAY,
  },
  {
    rank: 2,
    userId: ASH,
    displayName: 'Ash',
    score: 160,
    turns: 22,
    left: 0,
    hpPermille: 0,
    redKos: 4,
    outcome: 'lost',
    playId: '55555555-5555-4555-8555-555555555555',
    isSelf: true,
  },
];

const buckets = (filled: Record<number, number>) =>
  Array.from({ length: 21 }, (_, i) => filled[i] ?? 0);

async function mockApi(page: Page, opts: { empty?: boolean; signedIn?: boolean } = {}) {
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({
      json: {
        accountsEnabled: true,
        isBetaTester: true,
        betaFlags: ['catalog.summit'],
        ...(opts.signedIn ? { user: { id: ASH, email: 'ash@example.com', name: 'Ash' } } : {}),
      },
    }),
  );
  await page.route('**/v1/leaderboard/summit?*', async (route: Route) => {
    const url = new URL(route.request().url());
    const board = url.searchParams.get('board');
    const scope = url.searchParams.get('scope') ?? 'global';
    const base = {
      board,
      scope,
      gameId: 'summit',
      difficulty: 'medium',
      date: url.searchParams.get('date') ?? TODAY,
      viewerRank: null,
    };
    if (opts.empty || scope === 'friends') return route.fulfill({ json: { ...base, entries: [] } });
    if (board === 'battle_daily') {
      return route.fulfill({ json: { ...base, entries: dailyEntries, viewerRank: 2 } });
    }
    if (board === 'battle_season') {
      return route.fulfill({
        json: {
          ...base,
          month: url.searchParams.get('month'),
          entries: [
            {
              rank: 1,
              userId: MISTY,
              displayName: 'Misty',
              seasonPoints: 1472,
              daysPlayed: 2,
              wins: 2,
            },
          ],
        },
      });
    }
    if (board === 'streak') {
      return route.fulfill({
        json: {
          ...base,
          entries: [
            { rank: 1, userId: MISTY, displayName: 'Misty', currentStreak: 3, maxStreak: 5 },
          ],
        },
      });
    }
    return route.fulfill({
      json: {
        ...base,
        entries: [
          { rank: 1, userId: MISTY, displayName: 'Misty', wins: 9, avgScore: 640, bestScore: 912 },
        ],
      },
    });
  });
  await page.route('**/v1/summit/summit/stats/*', (route) => {
    const date = new URL(route.request().url()).pathname.split('/').pop()!;
    if (opts.empty) {
      return route.fulfill({
        json: {
          gameId: 'summit',
          date,
          available: false,
          closed: false,
          plays: 0,
          wins: 0,
          scoreBuckets: buckets({}),
          leadHistogram: {},
          viewer: null,
        },
      });
    }
    return route.fulfill({
      json: {
        gameId: 'summit',
        date,
        available: true,
        closed: date < TODAY,
        plays: 8,
        wins: 3,
        scoreBuckets: buckets({ 2: 3, 3: 2, 12: 1, 14: 2 }),
        leadHistogram: { snorlax: 5, gengar: 3 },
        viewer: { score: 160, outcome: 'lost', percentile: 35.7, rank: 2 },
      },
    });
  });
  const journal = realJournal();
  await page.route(`**/v1/summit/summit/replay/${PLAY}`, (route) =>
    route.fulfill({
      json: {
        playId: PLAY,
        gameId: 'summit',
        date: PAST,
        displayName: 'Misty',
        outcome: journal.outcome,
        score: 736,
        turns: 19,
        left: 3,
        journal,
      },
    }),
  );
  await page.clock.install({ time: new Date(`${TODAY}T12:00:00Z`) });
  await page.clock.resume();
  await page.addInitScript(() => localStorage.setItem('encore_analytics_notice_dismissed', '1'));
}

test.describe('Summit leaderboard', () => {
  test('Today shows the chart, ranked rows, breakdowns and your percentile', async ({ page }) => {
    await mockApi(page);
    await page.goto('/summit/leaderboard');
    await expect(page.getByRole('heading', { name: 'Summit leaderboard' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('status').filter({ hasText: 'Top 64%' })).toContainText('rank 2');
    await expect(page.getByRole('figure')).toContainText('8 battles, 3 wins');
    const rows = page.locator('.summit-lbrow');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('Misty');
    await rows.first().getByRole('button').click();
    await expect(rows.first()).toContainText('Win');
    await expect(rows.first()).toContainText('+500');
    await expect(rows.first()).toContainText('Replays open after the day ends');
    const violations = (await new AxeBuilder({ page }).include('.summit-lb').analyze()).violations;
    expect(violations).toEqual([]);
  });

  test('a closed day opens a replay', async ({ page }) => {
    test.setTimeout(180_000);
    await mockApi(page);
    await page.goto(`/summit/leaderboard?date=${PAST}`);
    const first = page.locator('.summit-lbrow').first();
    await first.getByRole('button').first().click({ timeout: 30_000 });
    await first.getByRole('button', { name: 'View replay' }).click();
    const replay = page.getByRole('dialog', { name: 'Replay' });
    await expect(replay.getByRole('group', { name: 'Replay controls' })).toBeVisible({
      timeout: 60_000,
    });
    await replay.getByRole('button', { name: 'Close' }).click();
    await expect(replay).toBeHidden();
  });

  test('Season, Streaks and All-time tabs, and the Friends scope', async ({ page }) => {
    await mockApi(page);
    await page.goto('/summit/leaderboard');
    await page.getByRole('tab', { name: 'Season' }).click({ timeout: 30_000 });
    await expect(page.getByLabel('Month')).toHaveValue('2026-11');
    await expect(page.getByRole('cell', { name: '1472' })).toBeVisible();
    await page.getByRole('tab', { name: 'Streaks' }).click();
    await expect(page.getByRole('columnheader', { name: 'Current' })).toBeVisible();
    await page.getByRole('tab', { name: 'All-time' }).click();
    await expect(page.getByRole('cell', { name: '912' })).toBeVisible();
    await page.getByRole('button', { name: 'Friends' }).click();
    await expect(page.getByText('None of your friends are on this board yet.')).toBeVisible();
  });

  test('an empty day invites the first win and hides today’s chart', async ({ page }) => {
    await mockApi(page, { empty: true });
    await page.goto('/summit/leaderboard');
    await expect(page.getByText('Be the first to beat Red today.')).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText('appears after your official battle')).toBeVisible();
    await expect(page.getByText('Sign in and opt in to appear on the board.')).toBeVisible();
  });
});
