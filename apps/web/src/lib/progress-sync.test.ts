import type { TurnRecord } from '@encore/battle-engine';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const saveCatalogueProgressLocal = vi.fn();
const getCatalogueProgress = vi.fn();
const loadCatalogueProgressFromAccount = vi.fn();
const listAllPlayStates = vi.fn();
const savePlayState = vi.fn();
const clearPlayState = vi.fn();

vi.mock('./catalogue-progress.js', () => ({
  STITCH_CATALOGUE_VERSION: 'stitch-v2',
  WEAVE_CATALOGUE_VERSION: 'weave-v1',
  QUILT_CATALOGUE_VERSION: 'quilt-v1',
  LATTICE_CATALOGUE_VERSION: 'lattice-v1',
  POLAR_CATALOGUE_VERSION: 'polar-v1',
  CREST_CATALOGUE_VERSION: 'crest-v1',
  RUNG_CATALOGUE_VERSION: 'rung-v1',
  NEEDLE_CATALOGUE_VERSION: 'needle-v1',
  MELD_CATALOGUE_VERSION: 'meld-v1',
  SUMMIT_CATALOGUE_VERSION: 'summit-v1',
  GLYPH_CATALOGUE_VERSION: 'glyph-v2',
  GLYPH_DUO_CATALOGUE_VERSION: 'glyph-duo-v2',
  GLYPH_TRIO_CATALOGUE_VERSION: 'glyph-trio-v2',
  catalogueVersionForGame: (g: string) => `${g}-v`,
  getCatalogueProgress,
  loadCatalogueProgressFromAccount,
  saveCatalogueProgressLocal,
  clearLocalCatalogueProgress: vi.fn(),
}));

vi.mock('./play-state-db.js', () => ({
  listAllPlayStates,
  savePlayState,
  clearPlayState,
  isLegacyUndatedDailyKey: (key: string) => /:daily$/.test(key),
}));

vi.mock('./session.js', () => ({
  apiUrl: 'https://api.test',
}));

vi.mock('./progress-score.js', () => ({
  computePlayProgressScore: () => 3,
}));

vi.mock('./analytics.js', () => ({
  track: vi.fn(),
}));

vi.mock('./auth.js', () => ({
  getAuthUser: vi.fn().mockResolvedValue({ id: 'user-1', email: 'a@b.c' }),
}));

describe('syncProgressWithServer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCatalogueProgress.mockResolvedValue({ completed: {}, bonus: [] });
    loadCatalogueProgressFromAccount.mockReturnValue(null);
    listAllPlayStates.mockResolvedValue([]);
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => undefined,
    });
    vi.resetModules();
  });

  it('posts local snapshot including lattice and writes merged IDB results', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        catalogue: [
          {
            gameId: 'stitch',
            catalogVersion: 'stitch-v2',
            progress: {
              completed: { t1: { completedAt: '2026-01-01T00:00:00.000Z', bestTimeMs: 1000 } },
              bonus: [],
            },
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        playStates: [
          {
            storageKey: 'stitch:practice:abc',
            payload: {
              puzzle: {},
              playState: { path: [[0, 0]] },
              difficulty: 'easy',
              elapsedMs: 1,
            },
            progressScore: 1,
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { syncProgressWithServer, PROGRESS_SYNC_GAMES } = await import('./progress-sync.js');
    expect(PROGRESS_SYNC_GAMES.map((g) => g.gameId)).toEqual([
      'parlance',
      'stack',
      'kinship',
      'grove',
      'stitch',
      'weave',
      'quilt',
      'lattice',
      'polar',
      'crest',
      'rung',
      'needle',
      'meld',
      'summit',
      'glyph',
      'glyph-duo',
      'glyph-trio',
      'glyph-quad',
      'glyph-quint',
      'glyph-hex',
      'glyph-sept',
      'glyph-octo',
    ]);

    const snap = await syncProgressWithServer('user-1');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/v1/account/progress/sync',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0]![1].body));
    expect(body.catalogue.map((c: { gameId: string }) => c.gameId)).toEqual([
      'parlance',
      'stack',
      'kinship',
      'grove',
      'stitch',
      'weave',
      'quilt',
      'lattice',
      'polar',
      'crest',
      'rung',
      'needle',
      'meld',
      'summit',
      'glyph',
      'glyph-duo',
      'glyph-trio',
      'glyph-quad',
      'glyph-quint',
      'glyph-hex',
      'glyph-sept',
      'glyph-octo',
    ]);
    expect(saveCatalogueProgressLocal).toHaveBeenCalledWith(
      'stitch',
      'stitch-v2',
      expect.objectContaining({ completed: expect.any(Object) }),
    );
    expect(savePlayState).toHaveBeenCalledWith(
      'stitch:practice:abc',
      expect.objectContaining({ difficulty: 'easy' }),
    );
    expect(snap?.catalogue).toHaveLength(1);
  }, 20_000);

  it('does not upload legacy undated daily keys', async () => {
    listAllPlayStates.mockResolvedValue([
      {
        key: 'stitch:daily',
        value: { puzzle: {}, playState: {}, difficulty: 'easy', elapsedMs: 1 },
      },
      {
        key: 'stitch:daily:2026-09-19:easy',
        value: { puzzle: {}, playState: {}, difficulty: 'easy', elapsedMs: 2 },
      },
    ]);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        catalogue: [],
        playStates: [
          {
            storageKey: 'stitch:daily',
            payload: { puzzle: {}, playState: {}, difficulty: 'easy', elapsedMs: 9 },
            progressScore: 1,
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            storageKey: 'stitch:daily:2026-09-19:easy',
            payload: { puzzle: {}, playState: {}, difficulty: 'easy', elapsedMs: 2 },
            progressScore: 1,
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { syncProgressWithServer } = await import('./progress-sync.js');
    await syncProgressWithServer('user-1');

    const body = JSON.parse(String(fetchMock.mock.calls[0]![1].body));
    expect(body.playStates.map((p: { storageKey: string }) => p.storageKey)).toEqual([
      'stitch:daily:2026-09-19:easy',
    ]);
    expect(savePlayState).not.toHaveBeenCalledWith('stitch:daily', expect.anything());
    expect(savePlayState).toHaveBeenCalledWith(
      'stitch:daily:2026-09-19:easy',
      expect.objectContaining({ elapsedMs: 2 }),
    );
  });

  it('pullProgressFromServer GETs snapshot and writes IDB', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        catalogue: [
          {
            gameId: 'lattice',
            catalogVersion: 'lattice-v1',
            progress: { completed: {}, bonus: [] },
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        playStates: [],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { pullProgressFromServer } = await import('./progress-sync.js');
    await pullProgressFromServer();

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/v1/account/progress',
      expect.objectContaining({ credentials: 'include' }),
    );
    expect(saveCatalogueProgressLocal).toHaveBeenCalledWith(
      'lattice',
      'lattice-v1',
      expect.any(Object),
    );
  });

  it('skips catalogue push when signed out', async () => {
    const { getAuthUser } = await import('./auth.js');
    vi.mocked(getAuthUser).mockResolvedValueOnce(null);
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => undefined,
    });

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { pushCatalogueProgress } = await import('./progress-sync.js');
    await pushCatalogueProgress('stitch', 'stitch-v2', { completed: {}, bonus: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Summit journal merge on sync', { timeout: 20_000 }, () => {
  const KEY = 'summit:daily:2026-11-02:medium';

  /** A structurally valid worker record (six healthy Pokémon a side). */
  function craftRecord(options: {
    turn: number;
    action: { type: 'move'; idx: number };
    logHash: number;
  }): TurnRecord {
    const side = Array.from({ length: 6 }, (_, slot) => ({
      slot,
      species: `mon${slot}`,
      name: `mon${slot}`,
      hp: 300,
      maxhp: 300,
      status: '',
      fainted: false,
      item: '',
      ability: '',
      boosts: {},
    }));
    return {
      action: options.action,
      logHash: options.logHash,
      outcome: 'playing',
      snapshot: {
        p: side,
        r: side,
        pa: 0,
        ra: 0,
        turn: options.turn,
        outcome: 'playing',
        needSwitch: false,
        canSwitch: true,
        switches: [],
        moves: [],
      },
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    getCatalogueProgress.mockResolvedValue({ completed: {}, bonus: [] });
    loadCatalogueProgressFromAccount.mockReturnValue(null);
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => undefined,
    });
    vi.resetModules();
  });

  async function battleStates() {
    const { summitGameModule } = await import('@encore/game-summit');
    const puzzle = summitGameModule.generate({
      seed: 'sync-merge',
      difficulty: 'medium',
      date: '2026-11-02',
    }).puzzle;
    const started = summitGameModule.applyMove(summitGameModule.init(puzzle), {
      type: 'start',
    }).state;
    const turn = (state: typeof started, idx: number, hash: number) =>
      summitGameModule.applyMove(state, {
        type: 'turn',
        record: craftRecord({
          turn: state.turns.length + 1,
          action: { type: 'move', idx },
          logHash: hash,
        }),
      }).state;
    const one = turn(started, 0, 11);
    return { puzzle, started, one, two: turn(one, 1, 22), divergent: turn(started, 2, 99) };
  }

  const payload = (puzzle: unknown, playState: unknown) => ({
    puzzle,
    playState,
    difficulty: 'medium',
    elapsedMs: 5,
    date: '2026-11-02',
  });

  function mockServer(serverPlayStates: unknown[]) {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => ({
      ok: true,
      json: async () =>
        init?.method === 'POST'
          ? { ok: true, catalogue: [], playStates: [] }
          : { catalogue: [], playStates: serverPlayStates },
    }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  function uploadedKeys(fetchMock: ReturnType<typeof mockServer>): string[] {
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    return JSON.parse(String(post[1]!.body)).playStates.map(
      (p: { storageKey: string }) => p.storageKey,
    );
  }

  it('keeps the server copy of a divergent battle and flags a notice', async () => {
    const { puzzle, one, divergent } = await battleStates();
    listAllPlayStates.mockResolvedValue([{ key: KEY, value: payload(puzzle, divergent) }]);
    const fetchMock = mockServer([
      { storageKey: KEY, payload: payload(puzzle, one), progressScore: 1001 },
    ]);
    const { syncProgressWithServer, takeSummitSyncNotice } = await import('./progress-sync.js');
    await syncProgressWithServer('user-1');
    expect(uploadedKeys(fetchMock)).toEqual([]);
    expect(savePlayState).toHaveBeenCalledWith(KEY, expect.objectContaining({ playState: one }));
    expect(takeSummitSyncNotice(KEY)).toBe(true);
    expect(takeSummitSyncNotice(KEY)).toBe(false);
  });

  it('uploads a local extension of the server journal', async () => {
    const { puzzle, one, two } = await battleStates();
    listAllPlayStates.mockResolvedValue([{ key: KEY, value: payload(puzzle, two) }]);
    const fetchMock = mockServer([
      { storageKey: KEY, payload: payload(puzzle, one), progressScore: 1001 },
    ]);
    const { syncProgressWithServer, takeSummitSyncNotice } = await import('./progress-sync.js');
    await syncProgressWithServer('user-1');
    expect(uploadedKeys(fetchMock)).toEqual([KEY]);
    expect(takeSummitSyncNotice(KEY)).toBe(false);
  });

  it('uploads a guest in-progress battle after sign-in (claim)', async () => {
    const { puzzle, one } = await battleStates();
    listAllPlayStates.mockResolvedValue([{ key: KEY, value: payload(puzzle, one) }]);
    const fetchMock = mockServer([]);
    const { syncProgressWithServer } = await import('./progress-sync.js');
    await syncProgressWithServer('user-1');
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    const [uploaded] = JSON.parse(String(post[1]!.body)).playStates;
    expect(uploaded).toMatchObject({ storageKey: KEY, payload: { date: '2026-11-02' } });
  });
});
