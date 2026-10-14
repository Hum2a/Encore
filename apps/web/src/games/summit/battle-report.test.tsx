import type { BattleReport } from '@encore/battle-engine';
import { puzzleContext, summitContent, summitGameModule } from '@encore/game-summit';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BattleReportSheet } from './battle-report.js';
import type { BattleClientLike } from './engine.js';
import { luckLabel } from './summit-helpers.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { puzzle } = summitGameModule.generate({ seed: 'report-sheet', difficulty: 'medium' });
const playState = summitGameModule.applyMove(summitGameModule.init(puzzle), {
  type: 'start',
}).state;
const context = puzzleContext(summitContent, puzzle);

const REPORT: BattleReport = {
  turns: 12,
  mons: [
    {
      side: 'p',
      slot: 0,
      name: 'Gengar',
      damageDealt: 180,
      damageTaken: 100,
      kos: 2,
      fainted: true,
      movesUsed: 5,
      crits: 1,
      misses: 0,
    },
    {
      side: 'r',
      slot: 0,
      name: 'Snorlax',
      damageDealt: 100,
      damageTaken: 100,
      kos: 1,
      fainted: true,
      movesUsed: 4,
      crits: 0,
      misses: 1,
    },
  ],
  mvp: { slot: 0, name: 'Gengar' },
  biggestHit: { side: 'p', slot: 0, name: 'Gengar', move: 'Thunderbolt', percent: 64 },
  luck: {
    player: {
      crits: { observed: 1, expected: 0.4 },
      misses: { observed: 0, expected: 0.3 },
      secondary: { observed: 0, expected: 0.1 },
    },
    trainer: {
      crits: { observed: 0, expected: 0.3 },
      misses: { observed: 1, expected: 0.2 },
      secondary: { observed: 0, expected: 0 },
    },
  },
  luckMeter: 61,
};

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function client(overrides: Partial<BattleClientLike> = {}): BattleClientLike {
  return {
    init: vi.fn(),
    choose: vi.fn(),
    replay: vi.fn(),
    report: vi.fn(async () => REPORT),
    dispose: vi.fn(async () => {}),
    ...overrides,
  } as BattleClientLike;
}

async function render(c: BattleClientLike) {
  await act(async () => {
    root.render(
      <BattleReportSheet
        playState={playState}
        context={context}
        onClose={() => undefined}
        clientFactory={() => ({ client: Promise.resolve(c), started: 0 })}
      />,
    );
  });
  await act(async () => {});
}

describe('BattleReportSheet', () => {
  it('asks the worker for the journal report and shows MVP, luck and teams', async () => {
    const c = client();
    await render(c);
    expect(c.report).toHaveBeenCalledWith(
      expect.objectContaining({ format: expect.any(String) }),
      [],
    );
    expect(container.textContent).toContain('MVP');
    expect(container.textContent).toContain('Gengar');
    expect(container.textContent).toContain('Thunderbolt (64%)');
    expect(container.textContent).toContain('Luck: Lucky');
    expect(container.querySelector('[role="meter"]')?.getAttribute('aria-valuenow')).toBe('61');
    expect(c.dispose).toHaveBeenCalled();
  });

  it('says so when the report cannot be built', async () => {
    await render(client({ report: vi.fn(async () => Promise.reject(new Error('x'))) }));
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('could not be built');
  });

  it('labels the luck meter', () => {
    expect(luckLabel(40)).toBe('Lucky');
    expect(luckLabel(-30)).toBe('Unlucky');
    expect(luckLabel(5)).toBe('About even');
  });
});
