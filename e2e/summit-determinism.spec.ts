import { test, expect } from '@playwright/test';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { dailySeed } from '@encore/engine-core';
import { battleSetup, encodeSummit, generateSummit, summitContent } from '@encore/game-summit';

type Action = { type: 'move' | 'switch'; idx: number };

/**
 * 25 pinned journals (20 launch dailies and five Gen 9 exhibitions, first legal option
 * each turn) with the hashes Node computes. Every browser engine must match.
 */
function pinnedJournals() {
  const cases = [
    ...Array.from({ length: 20 }, (_, i) => ({
      gameId: 'summit',
      date: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
    })),
    ...['iris', 'diantha', 'kukui', 'leon', 'nemona'].map((trainer) => ({
      gameId: `summit-${trainer}`,
      date: '2026-11-16',
    })),
  ];
  return cases.map(({ gameId, date }, i) => {
    const { puzzle } = generateSummit(
      summitContent,
      gameId,
      dailySeed(gameId, date, 'medium'),
      date,
    );
    const lead = i % 6;
    const runtime = new BattleRuntime(battleSetup(puzzle, lead));
    let state = runtime.initial().state;
    const actions: Action[] = [];
    const hashes: number[] = [];
    while (state.outcome === 'playing' && actions.length < 60) {
      const move = state.moves.findIndex((m) => !m.disabled);
      const action: Action =
        state.needSwitch || move < 0
          ? { type: 'switch', idx: Math.min(...state.switches) }
          : { type: 'move', idx: move };
      const result = runtime.choose(action);
      actions.push(action);
      hashes.push(result.record!.logHash);
      state = result.state;
    }
    runtime.destroy();
    return {
      gameId,
      date,
      puzzle: encodeSummit(puzzle),
      lead,
      actions,
      hashes,
      outcome: state.outcome,
    };
  });
}

test.describe('Summit cross-engine determinism', () => {
  test('browser workers reproduce Node log hashes for 25 pinned journals', async ({ page }) => {
    test.setTimeout(300_000);
    const journals = pinnedJournals();
    await page.goto('/');
    await page.evaluate(async () => {
      const harness = await import(
        /* @vite-ignore */ '/src/games/summit/dev/determinism-harness.ts'
      );
      (window as unknown as { summitHarness: unknown }).summitHarness = harness;
    });
    for (const journal of journals) {
      const result = await page.evaluate(
        (j) =>
          (
            window as unknown as {
              summitHarness: typeof import('../apps/web/src/games/summit/dev/determinism-harness.js');
            }
          ).summitHarness.runJournal(j.gameId, j.puzzle, j.lead, j.actions),
        journal,
      );
      expect(result.hashes, `${journal.gameId} ${journal.date}`).toEqual(journal.hashes);
      expect(result.outcome, journal.date).toBe(journal.outcome);
    }
  });
});
