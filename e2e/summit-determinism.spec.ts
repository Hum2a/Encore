import { test, expect } from '@playwright/test';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { dailySeed } from '@encore/engine-core';
import { battleSetup, encodeSummit, generateSummit, summitContent } from '@encore/game-summit';

type Action = { type: 'move' | 'switch'; idx: number };

/**
 * 20 pinned journals (official dailies from 2026-11-01, first legal option
 * each turn) with the hashes Node computes. Every browser engine must match.
 */
function pinnedJournals() {
  return Array.from({ length: 20 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
    const { puzzle } = generateSummit(
      summitContent,
      'summit',
      dailySeed('summit', date, 'medium'),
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
    return { date, puzzle: encodeSummit(puzzle), lead, actions, hashes, outcome: state.outcome };
  });
}

test.describe('Summit cross-engine determinism', () => {
  test('browser workers reproduce Node log hashes for 20 pinned journals', async ({ page }) => {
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
          ).summitHarness.runJournal('summit', j.puzzle, j.lead, j.actions),
        journal,
      );
      expect(result.hashes, journal.date).toEqual(journal.hashes);
      expect(result.outcome, journal.date).toBe(journal.outcome);
    }
  });
});
