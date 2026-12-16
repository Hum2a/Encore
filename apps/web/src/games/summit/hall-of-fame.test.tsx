import type { HallOfFameEntry } from '@encore/game-summit';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hof = vi.hoisted(() => ({
  hallOfFameEntry: vi.fn((_state: unknown, meta: { mode: string; day: string | null }) => ({
    id: `id-${meta.mode}-${meta.day}`,
    ...meta,
  })),
}));
vi.mock('@encore/game-summit', async (original) => ({
  ...(await original<typeof import('@encore/game-summit')>()),
  hallOfFameEntry: hof.hallOfFameEntry,
  toJournal: () => ({}),
  validateJournalShape: () => ({ ok: true }),
}));
const db = vi.hoisted(() => ({ listAllPlayStates: vi.fn(async () => [] as unknown[]) }));
vi.mock('../../lib/play-state-db.js', () => db);
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

// In-memory storage: Node's own localStorage global can shadow jsdom's.
const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
});

const store = await import('./hall-of-fame-store.js');
const { HallOfFameParade, SummitHallOfFame, hofConfettiKeysForTests, resetHofConfettiForTests } =
  await import('./hall-of-fame.js');
const { SummitSkinProvider } = await import('./slots/index.js');
const { entryTeam } = store;
const { summitGameModule } = await import('@encore/game-summit');

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { puzzle } = summitGameModule.generate({ seed: 'hof-web', difficulty: 'medium' });
const entry = (id: string, day: string | null, wonAt: string): HallOfFameEntry => ({
  id,
  mode: day ? 'daily' : 'practice',
  day,
  challengeId: puzzle.challengeId,
  contentVersion: puzzle.contentVersion,
  teamSetIds: [...puzzle.teamSetIds],
  lead: 1,
  turns: 19,
  left: 3,
  score: 736,
  wonAt,
});

beforeEach(() => {
  localStorage.clear();
  resetHofConfettiForTests();
});
afterEach(() => vi.clearAllMocks());

describe('Hall of Fame store', () => {
  it('records wins once, newest first', () => {
    store.recordHallOfFame(entry('a', '2026-11-01', '2026-11-01T09:00:00Z'));
    store.recordHallOfFame(entry('b', '2026-11-03', '2026-11-03T09:00:00Z'));
    store.recordHallOfFame(entry('a', '2026-11-01', '2026-11-01T09:00:00Z'));
    expect(store.loadHallOfFame().map((e) => e.id)).toEqual(['b', 'a']);
  });

  it('survives junk in storage', () => {
    localStorage.setItem(store.HALL_OF_FAME_KEY, '{"nope":1}');
    expect(store.loadHallOfFame()).toEqual([]);
    localStorage.setItem(store.HALL_OF_FAME_KEY, '[{"id":1}]');
    expect(store.loadHallOfFame()).toEqual([]);
  });

  it('finds won Summit battles in play history (synced dailies included)', () => {
    const won = { phase: 'over', outcome: 'won', puzzle, turns: [] };
    const rows = [
      { key: 'summit:daily:2026-11-02:medium', value: { playState: won, date: '2026-11-02' } },
      { key: 'summit:archive:2026-10-30', value: { playState: won, date: '2026-10-30' } },
      { key: 'summit:practice', value: { playState: won } },
      { key: 'summit:daily:2026-11-04:medium', value: { playState: { ...won, outcome: 'lost' } } },
      { key: 'stitch:daily:2026-11-02:easy', value: { playState: won } },
    ];
    const found = store.hallOfFameFromPlayStates(rows, 'summit');
    expect(found.map((e) => [e.mode, e.day])).toEqual([
      ['daily', '2026-11-02'],
      ['archive', '2026-10-30'],
      ['practice', null],
    ]);
  });
});

describe('Hall of Fame page', () => {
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

  async function render() {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SummitHallOfFame game="summit" />
        </MemoryRouter>,
      );
    });
    await act(async () => {});
  }

  it('lists winning teams lead first', async () => {
    store.recordHallOfFame(entry('a', '2026-11-01', '2026-11-01T09:00:00Z'));
    await render();
    const team = entryTeam(entry('a', null, ''))!;
    expect(team[0]!.lead).toBe(true);
    const cards = container.querySelectorAll('.summit-trophy');
    expect(cards).toHaveLength(1);
    expect(cards[0]!.classList).toContain('summit-trophy--silver');
    expect(container.textContent).toContain(`${team[0]!.species} (lead)`);
    expect(container.querySelector('.summit-trophy__crown')).not.toBeNull();
    expect(container.querySelector('[aria-label="Battle Score 736, silver"]')).not.toBeNull();
    expect(container.textContent).toContain('19 turns');
    expect(container.querySelector('.summit-hof__stats')?.textContent).toContain('Wins1');
  });

  it('invites a first win when empty', async () => {
    await render();
    expect(container.textContent).toContain('Win a battle');
  });

  it('filters by tier and shares trophy text', async () => {
    store.recordHallOfFame(entry('a', '2026-11-01', '2026-11-01T09:00:00Z'));
    store.recordHallOfFame({
      ...entry('b', '2026-11-02', '2026-11-02T09:00:00Z'),
      score: 910,
      left: 6,
    });
    await render();
    const goldBtn = [...container.querySelectorAll('.summit-hof__filter')].find((b) =>
      b.textContent?.includes('Gold'),
    )!;
    await act(async () => (goldBtn as HTMLButtonElement).click());
    expect(container.querySelectorAll('.summit-trophy')).toHaveLength(1);
    const share = store.hallOfFameShareText(
      { ...entry('b', '2026-11-02', '2026-11-02T09:00:00Z'), score: 910, left: 6 },
      'https://encore.casa/summit/hall-of-fame',
    );
    expect(share).toContain('Battle Score 910');
    expect(share).toContain('flawless');
  });
});

describe('Hall of Fame parade', () => {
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

  it('shows score and turns on the parade plaque', async () => {
    const team = [{ species: 'Tyranitar', lead: true }];
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SummitSkinProvider>
            <HallOfFameParade
              team={team}
              animate={false}
              score={880}
              turns={14}
              left={6}
              teamSize={6}
            />
          </SummitSkinProvider>
        </MemoryRouter>,
      );
    });
    const plaque = container.querySelector('.summit-hof-parade__plaque');
    expect(plaque?.textContent).toContain('880');
    expect(plaque?.textContent).toContain('14');
    expect(plaque?.textContent).toContain('Flawless');
  });

  it('marks a ceremony key once across parade remounts', async () => {
    const team = [{ species: 'Tyranitar', lead: true }];
    const parade = (
      <MemoryRouter>
        <SummitSkinProvider>
          <HallOfFameParade team={team} animate ceremonyKey="win-a" />
        </SummitSkinProvider>
      </MemoryRouter>
    );
    await act(async () => {
      root.render(parade);
    });
    expect(hofConfettiKeysForTests()).toEqual(['win-a']);
    await act(async () => {
      root.render(null);
      root.render(parade);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(hofConfettiKeysForTests()).toEqual(['win-a']);
  });

  it('renders a horizontal ceremony with lead first', async () => {
    const team = [
      { species: 'Tyranitar', lead: true },
      { species: 'Gengar', lead: false },
    ];
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SummitSkinProvider>
            <HallOfFameParade team={team} animate={false} galleryTo="/summit/hall-of-fame" />
          </SummitSkinProvider>
        </MemoryRouter>,
      );
    });
    expect(container.querySelector('[aria-label="Entered the Hall of Fame"]')).not.toBeNull();
    expect(container.textContent).toContain('Hall of Fame');
    expect(container.textContent).toContain('Tyranitar');
    expect(container.querySelector('.summit-hof-parade__mon--lead')).not.toBeNull();
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/summit/hall-of-fame');
  });
});

describe('Hall of Fame helpers', () => {
  it('finds the best score for a challenge', () => {
    const a = entry('a', '2026-11-01', '2026-11-01T00:00:00Z');
    const b = { ...entry('b', '2026-11-02', '2026-11-02T00:00:00Z'), score: 910 };
    expect(store.bestScoreForChallenge([a, b], puzzle.challengeId)).toBe(910);
    expect(store.bestScoreForChallenge([a], 'other-challenge')).toBeNull();
  });

  it('frames wins by score and sums the headline stats', () => {
    expect(store.trophyTier(950)).toBe('gold');
    expect(store.trophyTier(700)).toBe('silver');
    expect(store.trophyTier(400)).toBe('bronze');
    const stats = store.hallOfFameStats([
      entry('a', '2026-11-01', '2026-11-01T00:00:00Z'),
      { ...entry('b', '2026-11-02', '2026-11-02T00:00:00Z'), score: 910, turns: 8, left: 6 },
    ]);
    expect(stats).toEqual({ wins: 2, bestScore: 910, fastestTurns: 8, flawless: 1, challenges: 1 });
  });
});
