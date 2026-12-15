import { coachAdvice, puzzleContext, summitContent, summitGameModule } from '@encore/game-summit';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Node 26's own localStorage global can shadow jsdom's.
const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
});
const api = vi.hoisted(() => ({
  fetchSummitBadges: vi.fn(async () => ({
    badges: [{ id: 'flawless', gameId: 'summit', earnedAt: '2026-11-03T10:00:00.000Z' }],
  })),
}));
vi.mock('../../lib/leaderboard-api.js', () => api);
vi.mock('../../lib/stats.js', () => ({
  fetchStats: vi.fn(async () => ({ currentStreak: 2, maxStreak: 2, gameId: 'summit' })),
}));
vi.mock('../../lib/play-state-db.js', () => ({
  listAllPlayStates: vi.fn(async () => []),
}));

const { DraftPicker } = await import('./draft-picker.js');
const { CoachPanel } = await import('./coach-panel.js');
const { BadgeCase } = await import('./badge-case.js');
const { loadLocalBadges, mergeBadges, recordLocalBadges } = await import('./badges-store.js');
const { Sprite } = await import('./slots/sprite.js');
const { SummitSkinProvider } = await import('./slots/index.js');

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { puzzle } = summitGameModule.generate({ seed: 's12-components', difficulty: 'medium' });
const context = puzzleContext(summitContent, puzzle);

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  memory.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
});

const render = async (node: React.ReactNode) => {
  await act(async () => root.render(<SummitSkinProvider>{node}</SummitSkinProvider>));
  await act(async () => {});
};
const buttons = () => [...container.querySelectorAll('button')];

describe('DraftPicker', () => {
  it('keeps picks in order, caps them and confirms', async () => {
    const onConfirm = vi.fn();
    const offer = [...context.team, ...context.team.slice(0, 2)].map((s, i) => ({
      ...s,
      id: `${s.id}-${i}`,
    }));
    await render(<DraftPicker offer={offer} pick={3} onConfirm={onConfirm} />);
    const sets = [...container.querySelectorAll<HTMLButtonElement>('.summit-draft__set')];
    expect(sets).toHaveLength(8);
    const keep = buttons().find((b) => b.textContent === 'Keep these 3')!;
    expect(keep.disabled).toBe(true);
    await act(async () => {
      sets[4]!.click();
      sets[1]!.click();
      sets[6]!.click();
    });
    expect(sets[0]!.disabled).toBe(true);
    expect(sets[1]!.textContent).toContain('(#2)');
    await act(async () => keep.click());
    expect(onConfirm).toHaveBeenCalledWith([4, 1, 6]);
  });

  it('undoes the last pick and clears all before lock', async () => {
    const onConfirm = vi.fn();
    const offer = [...context.team, ...context.team.slice(0, 2)].map((s, i) => ({
      ...s,
      id: `${s.id}-undo-${i}`,
    }));
    await render(<DraftPicker offer={offer} pick={3} onConfirm={onConfirm} />);
    const sets = [...container.querySelectorAll<HTMLButtonElement>('.summit-draft__set')];
    await act(async () => {
      sets[0]!.click();
      sets[2]!.click();
    });
    expect(container.textContent).toContain('(#1)');
    await act(async () =>
      buttons()
        .find((b) => b.textContent === 'Undo last pick')!
        .click(),
    );
    expect(container.textContent).not.toContain('(#2)');
    await act(async () => {
      sets[2]!.click();
      sets[4]!.click();
    });
    await act(async () =>
      buttons()
        .find((b) => b.textContent === 'Clear all')!
        .click(),
    );
    expect(buttons().find((b) => b.textContent === 'Keep these 3')!.disabled).toBe(true);
  });
});

describe('CoachPanel', () => {
  it('asks first (with the cost on official days), then offers the leads', async () => {
    const onAsk = vi.fn();
    const onLead = vi.fn();
    await render(
      <CoachPanel
        advice={null}
        practice={false}
        showCostTip
        onDismissCostTip={vi.fn()}
        onAsk={onAsk}
        onLead={onLead}
      />,
    );
    expect(container.textContent).toContain('25 Battle Score');
    await act(async () => {
      buttons()
        .find((b) => b.textContent?.includes('Ask the coach'))!
        .click();
    });
    expect(onAsk).toHaveBeenCalled();

    const advice = coachAdvice(context.team, context.trainer, 3);
    await render(<CoachPanel advice={advice} practice={false} onAsk={onAsk} onLead={onLead} />);
    expect(container.textContent).toContain('leads into Pikachu');
    await act(async () => buttons()[0]!.click());
    expect(onLead).toHaveBeenCalledWith(advice.picks[0]!.slot);
  });
});

describe('badges on this device', () => {
  const win = { outcome: 'won' as const, forfeited: false, left: 6, hpPermille: 900, turns: 12 };

  it('records official badges once and merges with account badges', () => {
    expect(recordLocalBadges('summit', win, [], '2026-11-02T00:00:00Z').map((b) => b.id)).toEqual([
      'first-win',
      'flawless',
    ]);
    expect(recordLocalBadges('summit', win, [])).toEqual([]);
    expect(loadLocalBadges()).toHaveLength(2);
    const merged = mergeBadges(loadLocalBadges(), [
      { id: 'flawless', gameId: 'summit', earnedAt: '2026-11-01T00:00:00Z' },
    ]);
    expect(merged.find((b) => b.id === 'flawless')!.earnedAt).toBe('2026-11-01T00:00:00Z');
  });

  it('shows the badge case with account and local badges', async () => {
    recordLocalBadges('summit', { ...win, left: 3 }, [], '2026-11-02T00:00:00Z');
    await render(<BadgeCase />);
    expect(container.textContent).toContain('Next badge:');
    expect(container.textContent).toContain('Badges (2 of 9)');
    const earned = container.querySelectorAll('.summit-badge--earned');
    expect([...earned].map((e) => e.getAttribute('aria-label'))).toEqual([
      'First win: earned',
      'Flawless: earned',
    ]);
  });
});

describe('animated sprites', () => {
  const mm = (reduce: boolean) =>
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce') }));

  it('uses gen5 animations, and still sprites when motion is reduced', async () => {
    mm(false);
    await render(<Sprite species="Gengar" style="gen5ani" />);
    expect(container.querySelector('img')!.getAttribute('src')).toMatch(/gen5ani\/gengar\.gif$/);
    mm(true);
    await render(<Sprite species="Gengar" style="gen5ani" shiny />);
    expect(container.querySelector('img')!.getAttribute('src')).toMatch(/gen3-shiny\/gengar\.png$/);
  });
});
