import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SummitCalendarDay } from '../../lib/admin-api.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const day = (date: string, overrides: Partial<SummitCalendarDay> = {}): SummitCalendarDay => ({
  date,
  challengeId: 'summit',
  contentVersion: 1,
  encoded: 'S1|x',
  balanceScore: 100,
  balancePassed: true,
  failedChecks: [],
  winRate: 0.55,
  trainer: 'Red',
  lead: 'Gengar',
  team: ['Gengar', 'Snorlax'],
  attempt: 2,
  pinned: true,
  editable: true,
  override: null,
  ...overrides,
});

const api = vi.hoisted(() => ({
  summitCalendar: vi.fn(),
  summitOverride: vi.fn(async () => ({ ok: true, encoded: 'S1|y' })),
  summitClearOverride: vi.fn(),
  summitLeaderboard: vi.fn(async () => ({
    ok: true,
    entries: [
      {
        userId: 'u1',
        displayName: 'Ash',
        score: 736,
        turns: 19,
        outcome: 'won',
        hidden: false,
        playId: 'p1',
      },
    ],
  })),
  hideBattleEntry: vi.fn(async () => ({ ok: true, hidden: true })),
}));
vi.mock('../../lib/admin-api.js', () => ({ adminApi: api }));
vi.mock('./shell.js', () => ({
  AdminPage: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const { AdminSummit } = await import('./summit.js');
const { formatWinRate, winRateOutOfBand, effectiveDay } = await import('./summit-helpers.js');

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.summitCalendar.mockResolvedValue({
    ok: true,
    gameId: 'summit',
    from: '2026-11-10',
    to: '2026-11-11',
    today: '2026-11-10',
    days: [
      day('2026-11-10', { editable: false }),
      day('2026-11-11', { winRate: 0.9, pinned: false, attempt: 0 }),
    ],
  });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
});

async function render() {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <AdminSummit />
      </MemoryRouter>,
    );
  });
  await act(async () => {});
}

const button = (label: string) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent === label)!;

describe('AdminSummit', () => {
  it('lists days with balance and win rate, and only future days are editable', async () => {
    await render();
    const rows = container.querySelectorAll('.admin-summit__table tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toContain('55%');
    expect(rows[0]!.textContent).toContain('Index #2');
    expect(rows[0]!.querySelector('button')).toBeNull();
    expect(rows[1]!.querySelector('.admin-summit__flag')?.textContent).toBe('90%');
    expect(rows[1]!.textContent).toContain('Generated #0');
  });

  it('saves another candidate as the override', async () => {
    await render();
    await act(async () => button('Override').click());
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    await act(async () => button('Save override').click());
    expect(api.summitOverride).toHaveBeenCalledWith({
      gameId: 'summit',
      date: '2026-11-11',
      attempt: 1,
      note: null,
    });
  });

  it('loads and moderates a day of the leaderboard', async () => {
    await render();
    await act(async () => button('Load entries').click());
    expect(container.textContent).toContain('Ash');
    await act(async () => button('Hide').click());
    expect(api.hideBattleEntry).toHaveBeenCalledWith(
      'summit',
      expect.any(String),
      'u1',
      true,
      'medium',
    );
  });

  it('formats and flags win rates', () => {
    expect(formatWinRate(null)).toBe('not simulated');
    expect(formatWinRate(0.554)).toBe('55%');
    expect(winRateOutOfBand(0.1)).toBe(true);
    expect(winRateOutOfBand(0.5)).toBe(false);
    expect(winRateOutOfBand(null)).toBe(false);
    const preview = { ...day('2026-11-12'), team: ['Mew'] };
    expect(
      effectiveDay(
        day('2026-11-12', {
          override: { preview, note: null, updatedAt: '', updatedBy: null },
        }),
      ).team,
    ).toEqual(['Mew']);
  });
});
