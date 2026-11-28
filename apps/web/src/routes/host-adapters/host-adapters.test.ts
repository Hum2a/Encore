import {
  answersShareLetter,
  glyphDuoGameModule,
  glyphGameModule,
  type GlyphPlayState,
  type GlyphPuzzle,
} from '@encore/game-glyph';
import type { AnyGameModule } from '@encore/engine-core';
import {
  practiceToday,
  summitGameModule,
  type SummitPlayState,
  type SummitPuzzle,
} from '@encore/game-summit';
import { practiceSeed } from '@encore/engine-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getHostAdapter, loadHostAdapter, type HostContext, type PersistedState } from './index.js';

function ctx(overrides: Partial<HostContext> = {}): HostContext {
  return {
    gameId: 'stitch',
    mode: 'daily',
    date: '2026-11-02',
    difficulty: 'easy',
    practiceToken: null,
    searchParams: new URLSearchParams(),
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getHostAdapter', () => {
  it('maps every game family to its adapter', () => {
    expect(getHostAdapter('kinship').counters).toBeTypeOf('function');
    expect(getHostAdapter('pokeguess').defaultDifficulty(null)).toBe('medium');
    expect(getHostAdapter('pokeguess').load).toBeTypeOf('function');
    expect(getHostAdapter('atlas').counters).toBeTypeOf('function');
    expect(getHostAdapter('atlas').catalogue).toBe(true);
    expect(getHostAdapter('atlas-europe')).toBe(getHostAdapter('atlas'));
    expect(getHostAdapter('glyph-duo').rejectReason).toBeTypeOf('function');
    expect(getHostAdapter('glyph-scaffold').catalogue).toBe(false);
    expect(getHostAdapter('glyph-constraint').catalogue).toBe(false);
    expect(getHostAdapter('glyph').catalogue).toBe(true);
    expect(getHostAdapter('summit').ownsResult).toBe(true);
    expect(getHostAdapter('stitch').shareText).toBeTypeOf('function');
    expect(getHostAdapter('needle').catalogue).toBe(true);
    expect(getHostAdapter('stub').catalogue).toBe(false);
  });

  it('keeps each game default difficulty', () => {
    expect(getHostAdapter('stitch').defaultDifficulty(null)).toBe('easy');
    expect(getHostAdapter('stitch').defaultDifficulty('hard')).toBe('hard');
    expect(getHostAdapter('glyph').defaultDifficulty(null)).toBe('easy');
    expect(getHostAdapter('stub').defaultDifficulty(null)).toBe('medium');
    expect(getHostAdapter('atlas').defaultDifficulty(null)).toBe('medium');
    expect(getHostAdapter('atlas').defaultDifficulty('hard')).toBe('medium');
    expect(getHostAdapter('kinship').defaultDifficulty('expert')).toBe('easy');
    expect(getHostAdapter('kinship').defaultDifficulty('hard')).toBe('hard');
    // Summit tiers (v2): a valid ?difficulty= wins, anything else is the remembered tier.
    expect(getHostAdapter('summit').defaultDifficulty('hard')).toBe('hard');
    expect(getHostAdapter('summit').defaultDifficulty('expert')).toBe('medium');
    expect(getHostAdapter('summit').defaultDifficulty(null)).toBe('medium');
  });

  it('remembers the Summit tier picked', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    const summit = getHostAdapter('summit');
    expect(summit.difficultyChange!('hard', ctx({ gameId: 'summit' }))).toBe('query');
    expect(summit.defaultDifficulty(null)).toBe('hard');
    // Ordinary practice shares one save slot, so a new tier starts a fresh battle.
    const fresh = summit.difficultyChange!('easy', ctx({ gameId: 'summit', mode: 'practice' }));
    expect(fresh).toEqual({
      navigate: expect.stringMatching(/^\/summit\/practice\?difficulty=easy&token=[0-9a-f-]{36}$/),
    });
    expect(summit.defaultDifficulty(null)).toBe('easy');
    expect(summit.difficultyChange!('expert', ctx({ gameId: 'summit' }))).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('Kinship adapter', () => {
  const kinship = getHostAdapter('kinship');

  it('keeps per-difficulty archive and practice keys', () => {
    const base = { gameId: 'kinship', difficulty: 'hard' };
    expect(kinship.storageKey!(ctx({ ...base, mode: 'archive' }))).toBe(
      'kinship:archive:2026-11-02:hard',
    );
    expect(kinship.storageKey!(ctx({ ...base, mode: 'practice', date: undefined }))).toBe(
      'kinship:practice:hard',
    );
    expect(kinship.storageKey!(ctx({ ...base, mode: 'daily' }))).toBeNull();
  });

  it('navigates difficulty changes and sends Next to random practice', () => {
    const named = ctx({ gameId: 'kinship', mode: 'practice', practiceToken: 'abc' });
    expect(kinship.difficultyChange!('hard', named)).toEqual({
      navigate: '/kinship/practice?difficulty=hard',
    });
    expect(kinship.difficultyChange!('hard', ctx({ gameId: 'kinship' }))).toBe('query');
    expect(kinship.nextIsRandomPractice!(named)).toBe(true);
    expect(
      kinship.nextIsRandomPractice!({ ...named, practiceToken: 'kinship-cat-v1-easy-0001' }),
    ).toBe(false);
  });

  it('counts guesses and hints', () => {
    expect(kinship.counters!({ guesses: [1, 2, 3], hints: ['a'] })).toEqual({
      moves: 3,
      hints: 1,
    });
  });
});

describe('Grove adapter', () => {
  const grove = getHostAdapter('grove');

  it('keeps per-difficulty archive and practice keys', () => {
    const base = { gameId: 'grove', difficulty: 'easy' };
    expect(grove.storageKey!(ctx({ ...base, mode: 'archive' }))).toBe(
      'grove:archive:2026-11-02:easy',
    );
    expect(grove.storageKey!(ctx({ ...base, mode: 'practice', date: undefined }))).toBe(
      'grove:practice:easy',
    );
    expect(
      grove.difficultyChange!(
        'hard',
        ctx({ gameId: 'grove', mode: 'practice', practiceToken: 'abc' }),
      ),
    ).toEqual({
      navigate: '/grove/practice?difficulty=hard',
    });
  });
});

describe('Glyph adapter', () => {
  const glyph = getHostAdapter('glyph');
  const mod = glyphGameModule as unknown as AnyGameModule;
  const { puzzle } = mod.generate({ seed: 'host-adapter', difficulty: 'easy' });

  it('shows only typed rejection reasons and picks move sounds', () => {
    expect(glyph.rejectReason!('short')).toBe('short');
    expect(glyph.rejectReason!('over')).toBeNull();
    expect(glyph.moveSfx!({ type: 'type' }, false)).toBe('move');
    expect(glyph.moveSfx!({ type: 'submit' }, false)).toBe('word');
    expect(glyph.moveSfx!({ type: 'submit' }, true)).toBeNull();
  });

  it('applies hard mode only before the first guess', () => {
    const fresh = mod.init(puzzle);
    const hard = glyph.prepareState!(mod, fresh, {
      hardMode: true,
      mode: 'daily',
    }) as GlyphPlayState;
    expect(hard.hardMode).toBe(true);
    expect(glyph.prepareState!(mod, fresh, { hardMode: false, mode: 'daily' })).toBe(fresh);
  });

  it('applies practice drills before the first guess and ignores them on daily', () => {
    const fresh = mod.init(puzzle) as GlyphPlayState;
    const greens = glyph.prepareState!(mod, fresh, {
      hardMode: false,
      mode: 'practice',
      drill: 'greens-in-3',
    }) as GlyphPlayState;
    expect(greens.drill).toBe('greens-in-3');
    expect(greens.hardMode).toBe(false);

    const hardOnly = glyph.prepareState!(mod, fresh, {
      hardMode: false,
      mode: 'practice',
      drill: 'hard-only',
    }) as GlyphPlayState;
    expect(hardOnly.drill).toBe('hard-only');
    expect(hardOnly.hardMode).toBe(true);

    const dailyIgnores = glyph.prepareState!(mod, fresh, {
      hardMode: false,
      mode: 'daily',
      drill: 'keyboard-only',
    }) as GlyphPlayState;
    expect(dailyIgnores.drill).toBeNull();
  });

  it('validates saves and uses a staff override for dailies', async () => {
    const state = mod.init(puzzle);
    expect(
      glyph.validateSaved({ puzzle, playState: state, difficulty: 'easy', elapsedMs: 0 }),
    ).toBe(true);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        encodedPuzzle: mod.encode(puzzle),
        note: '  Shared letter day  ',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const loaded = await glyph.loadPuzzle!({
      ...ctx({ gameId: 'glyph' }),
      mod,
      token: 't',
      generate: vi.fn(),
    });
    expect(loaded?.puzzle).toEqual(puzzle);
    expect(loaded?.note).toBe('Shared letter day');
    expect(
      await glyph.loadPuzzle!({
        ...ctx({ gameId: 'glyph', mode: 'practice' }),
        mod,
        token: 't',
        generate: vi.fn(),
      }),
    ).toBeNull();
  });

  it('opts into linked practice via ?linked=1 without changing classic generate', async () => {
    const duo = getHostAdapter('glyph-duo');
    const duoMod = glyphDuoGameModule as unknown as AnyGameModule;
    const linked = await duo.loadPuzzle!({
      ...ctx({
        gameId: 'glyph-duo',
        mode: 'practice',
        date: undefined,
        searchParams: new URLSearchParams('linked=1'),
      }),
      mod: duoMod,
      token: 'linked-practice-seed',
      generate: vi.fn(),
    });
    expect(linked).not.toBeNull();
    const answers = (linked!.puzzle as GlyphPuzzle).answers;
    expect(answers).toHaveLength(2);
    expect(answersShareLetter(answers)).toBe(true);
    expect(
      await duo.loadPuzzle!({
        ...ctx({ gameId: 'glyph-duo', mode: 'practice', date: undefined }),
        mod: duoMod,
        token: 'linked-practice-seed',
        generate: vi.fn(),
      }),
    ).toBeNull();
  });
});

describe('Stitch share text', () => {
  it('is only offered once solved', () => {
    const share = getHostAdapter('stitch').shareText!;
    const input = {
      ...ctx({ difficulty: 'medium' }),
      playState: {},
      elapsedMs: 75_000,
      hintsUsed: 1,
      currentStreak: 3,
    };
    expect(share({ ...input, solved: false })).toBeUndefined();
    expect(share({ ...input, solved: true })).toBe(
      'Encore Stitch · 2026-11-02\n6×6 · 1:15 · streak 3 · 1 hint',
    );
    expect(
      share({
        ...input,
        solved: true,
        playState: { path: [0, 1, 2], puzzle: { rows: 6, cols: 6 } },
      }),
    ).toBe('Encore Stitch · 2026-11-02\n6×6 · 1:15 · path 3 of 36 cells · streak 3 · 1 hint');
  });
});

describe('Summit adapter', () => {
  const summit = getHostAdapter('summit');
  const mod = summitGameModule as unknown as AnyGameModule;
  const daily = summitGameModule.generate({
    seed: 'host-daily',
    difficulty: 'medium',
    date: '2026-11-02',
  }).puzzle;
  const save = (playState: unknown, puzzle: unknown = daily): PersistedState => ({
    puzzle,
    playState,
    difficulty: 'medium',
    elapsedMs: 0,
    date: '2026-11-02',
  });

  it('keys practice-today saves by day and resumes unfinished dailies from the archive', () => {
    const today = ctx({
      gameId: 'summit',
      mode: 'practice',
      difficulty: 'medium',
      searchParams: new URLSearchParams('today=2026-11-02'),
    });
    expect(summit.storageKey!(today)).toBe('summit:practice:today:2026-11-02');
    // Off medium, practice-today and archive saves are per tier (medium keeps the old keys).
    expect(summit.storageKey!({ ...today, difficulty: 'hard' })).toBe(
      'summit:practice:today:2026-11-02:hard',
    );
    const archive2 = ctx({ gameId: 'summit', mode: 'archive', difficulty: 'easy' });
    expect(summit.storageKey!(archive2)).toBe('summit:archive:2026-11-02:easy');
    expect(summit.storageKey!({ ...archive2, difficulty: 'medium' })).toBeNull();
    expect(summit.storageKey!(ctx({ gameId: 'summit', mode: 'practice' }))).toBeNull();
    expect(
      summit.fallbackKeys!(ctx({ gameId: 'summit', mode: 'archive', difficulty: 'medium' })),
    ).toEqual(['summit:daily:2026-11-02:medium']);
    expect(
      summit.fallbackKeys!(ctx({ gameId: 'summit', mode: 'archive', difficulty: 'hard' })),
    ).toEqual(['summit:daily:2026-11-02:hard']);
    const lead = summitGameModule.init(daily);
    const over = summitGameModule.applyMove(
      summitGameModule.applyMove(lead, { type: 'start' }).state,
      { type: 'forfeit' },
    ).state;
    expect(summit.adoptFallback!(save(lead))).toBe(true);
    expect(summit.adoptFallback!(save(over))).toBe(false);
  });

  it('blocks today and later in the archive', () => {
    const archive = (date: string) => ctx({ gameId: 'summit', mode: 'archive', date });
    expect(summit.blockedReason!(archive('2026-11-02'), '2026-11-02')).toMatch(/archive/);
    expect(summit.blockedReason!(archive('2026-11-03'), '2026-11-02')).toMatch(/archive/);
    expect(summit.blockedReason!(archive('2026-11-01'), '2026-11-02')).toBeNull();
    expect(summit.blockedReason!(ctx({ gameId: 'summit' }), '2026-11-02')).toBeNull();
  });

  it('starts the play at Start battle and rolls the day only before it', () => {
    const lead = summitGameModule.init(daily);
    const battle = summitGameModule.applyMove(lead, { type: 'start' }).state;
    expect(summit.playStarted!(lead)).toBe(false);
    expect(summit.playStarted!(battle)).toBe(true);
    expect(summit.canRollDate!(lead)).toBe(true);
    expect(summit.canRollDate!(battle)).toBe(false);
    expect(summit.counters!(battle)).toEqual({ moves: 0, hints: 0 });
  });

  it('validates saves against frozen content and the journal check', async () => {
    const full = await loadHostAdapter('summit');
    const lead = summitGameModule.init(daily);
    expect(full.validateSaved(save(lead))).toBe(true);
    expect(full.validateSaved(save({ ...lead, turns: 'nope' }))).toBe(false);
    const foreign = { ...daily, teamSetIds: ['missingno', ...daily.teamSetIds.slice(1)] };
    expect(full.validateSaved(save(summitGameModule.init(foreign as SummitPuzzle), foreign))).toBe(
      false,
    );
  });

  it('builds practice-today from the daily team on fresh seeds', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const full = await loadHostAdapter('summit');
    const generate = vi.fn().mockResolvedValue({ puzzle: daily, solution: null });
    const loaded = await full.loadPuzzle!({
      ...ctx({
        gameId: 'summit',
        mode: 'practice',
        date: undefined,
        difficulty: 'medium',
        searchParams: new URLSearchParams('today=2026-11-02'),
      }),
      mod,
      token: 'tok',
      generate,
    });
    expect(generate).toHaveBeenCalledWith({
      seed: 'tok',
      difficulty: 'medium',
      mode: 'daily',
      date: '2026-11-02',
    });
    expect(loaded?.puzzle).toEqual(practiceToday(daily, practiceSeed('summit', '2026-11-02:tok')));
  });

  it('sends the battle payload only for finished attempts', async () => {
    const full = await loadHostAdapter('summit');
    const battle = summitGameModule.applyMove(summitGameModule.init(daily), {
      type: 'start',
    }).state;
    expect(full.completionExtras!(battle)).toBeNull();
    const over = summitGameModule.applyMove(battle, { type: 'forfeit' }).state as SummitPlayState;
    expect(full.completionExtras!(over)).toMatchObject({
      battle: { outcome: 'lost', forfeited: true },
    });
  });
});

describe('grid quality policies', () => {
  it('reports rejected Needle choices without changing puzzle generation', () => {
    const adapter = getHostAdapter('needle');
    expect(adapter.rejectReason?.('decoy')).toContain('does not fit all the clues');
    expect(adapter.defaultDifficulty('invalid')).toBe('easy');
  });

  it('keeps a Meld save only when the board shape matches and names illegal merges', () => {
    const adapter = getHostAdapter('meld');
    expect(adapter.catalogue).toBe(true);
    expect(adapter.rejectReason?.('mismatch')).toBe('Those numbers do not match.');
    expect(adapter.rejectReason?.('wildcard-pair')).toBe('Two wildcards cannot merge.');
    const cells = Array.from({ length: 9 }, () => null);
    expect(
      adapter.validateSaved?.({
        puzzle: { version: 1, size: 3, cells },
        playState: { cells, history: [], selected: null, merges: 0 },
        difficulty: 'easy',
        elapsedMs: 0,
      }),
    ).toBe(true);
    expect(
      adapter.validateSaved?.({
        puzzle: { version: 1, size: 6, cells: [] },
        playState: { cells: [], history: [] },
        difficulty: 'easy',
        elapsedMs: 0,
      }),
    ).toBe(false);
  });

  it('only offers legacy saves for non-curated practice and archive', () => {
    const adapter = getHostAdapter('quilt');
    expect(adapter.fallbackKeys?.(ctx({ gameId: 'quilt', mode: 'practice' }))).toHaveLength(1);
    expect(adapter.fallbackKeys?.(ctx({ gameId: 'quilt', mode: 'archive' }))).toHaveLength(1);
    expect(
      adapter.fallbackKeys?.(
        ctx({ gameId: 'quilt', mode: 'practice', practiceToken: 'quilt-cat-v1-hard-0000' }),
      ),
    ).toEqual([]);
    expect(adapter.fallbackKeys?.(ctx({ gameId: 'quilt', mode: 'daily' }))).toEqual([]);
  });
});

it('separates random practice and archive difficulties without changing curated keys', () => {
  const adapter = getHostAdapter('quilt');
  const practice = ctx({ gameId: 'quilt', mode: 'practice', practiceToken: 'random-token' });
  expect(adapter.storageKey?.(practice)).toBe('quilt:practice:random-token:easy');
  expect(adapter.storageKey?.({ ...practice, difficulty: 'hard' })).toBe(
    'quilt:practice:random-token:hard',
  );
  expect(
    adapter.storageKey?.({
      ...practice,
      practiceToken: 'quilt-cat-v1-hard-0000',
      difficulty: 'hard',
    }),
  ).toBe('quilt:practice:quilt-cat-v1-hard-0000');
  expect(adapter.storageKey?.({ ...practice, mode: 'archive', date: '2026-10-17' })).toBe(
    'quilt:archive:2026-10-17:easy',
  );
  expect(adapter.nextIsRandomPractice?.(practice)).toBe(true);
  expect(
    adapter.nextIsRandomPractice?.({ ...practice, practiceToken: 'quilt-cat-v1-hard-0000' }),
  ).toBe(false);
});
