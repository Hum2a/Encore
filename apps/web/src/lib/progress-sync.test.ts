import { beforeEach, describe, expect, it, vi } from 'vitest';

const saveCatalogueProgressLocal = vi.fn();
const getCatalogueProgress = vi.fn();
const loadCatalogueProgressFromAccount = vi.fn();
const listAllPlayStates = vi.fn();
const savePlayState = vi.fn();

vi.mock('./catalogue-progress.js', () => ({
  STITCH_CATALOGUE_VERSION: 'stitch-v2',
  WEAVE_CATALOGUE_VERSION: 'weave-v1',
  QUILT_CATALOGUE_VERSION: 'quilt-v1',
  catalogueVersionForGame: (g: string) => `${g}-v`,
  getCatalogueProgress,
  loadCatalogueProgressFromAccount,
  saveCatalogueProgressLocal,
  clearLocalCatalogueProgress: vi.fn(),
}));

vi.mock('./play-state-db.js', () => ({
  listAllPlayStates,
  savePlayState,
}));

vi.mock('./session.js', () => ({
  apiUrl: 'https://api.test',
}));

vi.mock('./progress-score.js', () => ({
  computePlayProgressScore: () => 3,
}));

describe('syncProgressWithServer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCatalogueProgress.mockResolvedValue({ completed: {}, bonus: [] });
    loadCatalogueProgressFromAccount.mockReturnValue(null);
    listAllPlayStates.mockResolvedValue([]);
  });

  it('posts local snapshot and writes merged IDB results', async () => {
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
            payload: { version: 1, playState: { path: [[0, 0]] }, elapsedMs: 1, updatedAt: 1 },
            progressScore: 1,
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { syncProgressWithServer } = await import('./progress-sync.js');
    const snap = await syncProgressWithServer('user-1');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/v1/account/progress/sync',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    expect(saveCatalogueProgressLocal).toHaveBeenCalledWith(
      'stitch',
      'stitch-v2',
      expect.objectContaining({ completed: expect.any(Object) }),
    );
    expect(savePlayState).toHaveBeenCalledWith(
      'stitch:practice:abc',
      expect.objectContaining({ version: 1 }),
    );
    expect(snap?.catalogue).toHaveLength(1);
  });
});
