import { FeedbackButton } from '../components/feedback-button.js';
import type { StatsResponse } from '@encore/shared';
import { dailySeed, type AnyGameModule, type StubPlayState } from '@encore/engine-core';
import { legalExtends, type StitchPlayState } from '@encore/game-stitch';
import { legalExtends as wendLegalExtends, type WeavePlayState } from '@encore/game-weave';
import type { QuiltPlayState } from '@encore/game-quilt';
import { atlasDisplayName, isAtlasGameId } from '@encore/game-atlas';
import { isGlyphGameId, type GlyphPlayState } from '@encore/game-glyph';
import {
  AppShell,
  BottomBar,
  DifficultyPicker,
  HintButton,
  ShareSheet,
  SidePanel,
  StatPanel,
  StreakBadge,
  Timer,
  UndoResetButtons,
  VictorySheet,
  vibrate,
  WebWorkerClient,
} from '@encore/ui-kit';
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BetaLockedNotice } from '../components/beta-locked.js';
import { BrandHomeLink } from '../components/brand-home-link.js';
import {
  isCatalogGameAccessible,
  isKnownGame,
  loadGameBoard,
  loadGameModule,
  type GameBoardProps,
  isSummitGameId,
} from '../games/registry.js';
import { SummitOffDay } from '../games/summit/summit-off-day.js';
import {
  dailyPlayStateKey,
  isCurrentDatedSave,
  loadPlayState,
  playStateKey,
  savePlayState,
  utcTodayIso,
} from '../lib/play-state-db.js';
import { computePlayProgressScore } from '../lib/progress-score.js';
import { clearPlayStateSynced, schedulePlayStateUpload } from '../lib/progress-sync.js';
import {
  curatedCataloguePuzzleId,
  findNextCataloguePlay,
  isCuratedCatalogueToken,
} from '../lib/catalogue.js';
import { catalogueVersionForGame, markCatalogueCompleted } from '../lib/catalogue-progress.js';
import { fetchBetaAccess, getAuthUser, signInWithMagicLink, type AuthUser } from '../lib/auth.js';
import { completePlay, startPlay } from '../lib/plays.js';
import { fetchLeaderboardProfile, fetchMyLeaderboardEntry } from '../lib/leaderboard-api.js';
import { fetchStats } from '../lib/stats.js';
import { ensureSession } from '../lib/session.js';
import { useDevTools } from '../lib/dev-mode.js';
import { track, trackPlayPath } from '../lib/analytics.js';
import {
  glyphShellCssVars,
  glyphShellDataAttrs,
  quiltShellCssVars,
  quiltShellDataAttrs,
  useGamePrefs,
  weaveShellCssVars,
  weaveShellDataAttrs,
  stitchShellCssVars,
  stitchShellDataAttrs,
} from '../lib/game-prefs.js';
import { playGameSfx, unlockGameSfx } from '../lib/game-sfx.js';
import { SummitTierPicker } from './summit-tier-picker.js';
import { HostSheet, ShellChrome, SheetBridge, UnknownGame } from './shell-chrome.js';
import './shell-day.css';
import './grid-family.css';
import {
  emptyBests,
  foldPersonalBest,
  formatEncoreTitle,
  formatMsShort,
  localTimeNote,
  playUiClick,
  readJson,
  rememberRecent,
  spoilerFreeShare,
  TIMER_KEY,
  undoDepth,
  type PersonalBests,
} from '../lib/shell-day.js';
import GenerateWorker from '../workers/generate.worker?worker';
import {
  fetchDailyOverride,
  getHostAdapter,
  glyphGameName,
  loadHostAdapter,
  type GameHostAdapter,
  type GameMode,
  type HostContext,
  type PersistedState,
} from './host-adapters/index.js';

export type { GameMode } from './host-adapters/index.js';

function persistedBoardState(
  puzzle: unknown,
  playState: unknown,
  difficulty: string,
  elapsedMs: number,
  date: string | undefined,
  mode: GameMode,
  game: string,
  practiceToken: string | null,
): PersistedState {
  const payload: PersistedState = {
    puzzle,
    playState,
    difficulty,
    elapsedMs,
  };
  if (date) payload.date = date;
  if ((mode === 'daily' || mode === 'archive') && date) {
    payload.seed = dailySeed(game, date, difficulty);
  } else if (practiceToken) {
    payload.seed = practiceToken;
  }
  return payload;
}

function todayIso(): string {
  return utcTodayIso();
}

function isBetaGrid(gameId: string): boolean {
  return (
    gameId === 'polar' ||
    gameId === 'crest' ||
    gameId === 'rung' ||
    gameId === 'needle' ||
    gameId === 'meld'
  );
}

function canUndoGame(gameId: string, playState: unknown): boolean {
  if (gameId === 'stub') {
    return ((playState as StubPlayState).guesses?.length ?? 0) > 0;
  }
  if (gameId === 'stitch') {
    return ((playState as StitchPlayState).path?.length ?? 0) > 1;
  }
  if (gameId === 'weave') {
    return ((playState as WeavePlayState).activePath?.length ?? 0) > 0;
  }
  if (gameId === 'quilt') {
    return ((playState as QuiltPlayState).history?.length ?? 0) > 0;
  }
  if (
    gameId === 'lattice' ||
    gameId === 'polar' ||
    gameId === 'crest' ||
    gameId === 'rung' ||
    gameId === 'needle' ||
    gameId === 'meld'
  ) {
    return ((playState as { history?: unknown[] }).history?.length ?? 0) > 0;
  }
  if (isGlyphGameId(gameId)) {
    return ((playState as GlyphPlayState).draft?.length ?? 0) > 0;
  }
  return false;
}

export function GameHost({ mode }: { mode: GameMode }) {
  const { game = 'stub', date: routeDate } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const baseAdapter = useMemo(() => getHostAdapter(game), [game]);
  const [loadedAdapter, setLoadedAdapter] = useState<{
    game: string;
    adapter: GameHostAdapter;
  } | null>(null);
  /** The adapter with its lazy hooks once the game module has loaded. */
  const adapterReady = !baseAdapter.load || loadedAdapter?.game === game;
  const adapter = loadedAdapter?.game === game ? loadedAdapter.adapter : baseAdapter;
  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;
  const [difficulty, setDifficulty] = useState(() => {
    const query = searchParams.get('difficulty');
    const adapterDifficulty = getHostAdapter(game).defaultDifficulty(query);
    if (query) return adapterDifficulty;
    try {
      const saved = localStorage.getItem(`encore:last-difficulty:${game}`);
      if (saved) return getHostAdapter(game).defaultDifficulty(saved);
    } catch {
      /* ignore */
    }
    return adapterDifficulty;
  });
  const practiceSeedParam = searchParams.get('seed');
  const [puzzle, setPuzzle] = useState<unknown>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [shakeToken, setShakeToken] = useState(0);
  const [rejectReason, setRejectReason] = useState<string | null>(null);
  /** Glyph staff override theme note - light eyebrow when daily comes from API. */
  const [themeNote, setThemeNote] = useState<string | null>(null);
  const [deadEndMsg, setDeadEndMsg] = useState<string | null>(null);
  const [replayPath, setReplayPath] = useState<number[] | null>(null);
  const { prefs: gamePrefs, updatePrefs: updateGamePrefs } = useGamePrefs(game);
  const hintsUsedRef = useRef(0);
  const moveCountRef = useRef(0);
  const [playState, setPlayState] = useState<unknown>(null);
  const [gameModule, setGameModule] = useState<AnyGameModule | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [running, setRunning] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [victoryOpen, setVictoryOpen] = useState(false);
  const [leaderboardRank, setLeaderboardRank] = useState<number | null>(null);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState<boolean | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [accountsEnabled, setAccountsEnabled] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [betaReady, setBetaReady] = useState(false);
  const [isBetaTester, setIsBetaTester] = useState(false);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [BoardComponent, setBoardComponent] = useState<ComponentType<GameBoardProps> | null>(null);
  const [generationEpoch, setGenerationEpoch] = useState(0);
  const [howtoOpen, setHowtoOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [hintAsk, setHintAsk] = useState(false);
  const [hintRemember, setHintRemember] = useState(false);
  const [boardHelpOpen, setBoardHelpOpen] = useState(false);
  const [showTimer, setShowTimer] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [shownMs, setShownMs] = useState(0);
  const [bests, setBests] = useState<PersonalBests>(emptyBests);
  const [tomorrowNote, setTomorrowNote] = useState(false);
  const [milestone, setMilestone] = useState<7 | 30 | null>(null);
  const [shareLocal, setShareLocal] = useState(false);
  const [solution, setSolution] = useState<unknown>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [nextBusy, setNextBusy] = useState(false);
  const { enabled: devTools } = useDevTools();
  const workerRef = useRef<WebWorkerClient | null>(null);
  const playIdRef = useRef<string | null>(null);
  const elapsedRef = useRef(0);
  const sessionReadyRef = useRef(false);
  const playStateRef = useRef<unknown>(null);
  const gameModuleRef = useRef<AnyGameModule | null>(null);
  /** Only persist under the key that currently owns puzzle/playState. */
  const activeStorageKeyRef = useRef<string | null>(null);
  /** Pending `startPlay` for attempts that start after load (Summit's Start battle). */
  const playStartRef = useRef<Promise<string | null> | null>(null);
  /** Wall-clock start for games without a visible timer (`adapter.wallClock`). */
  const wallStartRef = useRef<number | null>(null);
  /** A daily keeps its start date for the whole attempt when the adapter pins it. */
  const [pinnedToday, setPinnedToday] = useState(todayIso);

  gameModuleRef.current = gameModule;
  const hardModeRef = useRef(gamePrefs.hardMode);
  hardModeRef.current = gamePrefs.hardMode;

  const date = mode === 'daily' ? (baseAdapter.pinDailyDate ? pinnedToday : todayIso()) : routeDate;
  const isStitch = game === 'stitch';
  const isWeave = game === 'weave';
  const isQuilt = game === 'quilt';
  const isLattice = game === 'lattice';
  const isPolar = game === 'polar';
  const isCrest = game === 'crest';
  const isRung = game === 'rung';
  const isNeedle = game === 'needle';
  const isMeld = game === 'meld';
  const isGridFamily =
    isStitch ||
    isQuilt ||
    isWeave ||
    isLattice ||
    isPolar ||
    isCrest ||
    isRung ||
    isNeedle ||
    isMeld;
  const isParlance = game === 'parlance';
  const isStack = game === 'stack';
  const isKinship = game === 'kinship';
  const isGrove = game === 'grove';
  const isPokeguess = game === 'pokeguess';
  const isTaxonomy = isKinship || isGrove || isStack || isParlance;
  const isAtlas = isAtlasGameId(game);
  const isGlyph = isGlyphGameId(game);
  const isPathShell =
    isStitch ||
    isWeave ||
    isQuilt ||
    isLattice ||
    isPolar ||
    isCrest ||
    isRung ||
    isNeedle ||
    isMeld ||
    isGlyph ||
    isTaxonomy ||
    isAtlas ||
    isPokeguess;
  const practiceToken = mode === 'practice' ? searchParams.get('token') : null;
  const practiceTokenRef = useRef<string | null>(practiceToken);
  practiceTokenRef.current = practiceToken;

  const hostContext = useMemo<HostContext>(
    () => ({ gameId: game, mode, date, difficulty, practiceToken, searchParams }),
    [game, mode, date, difficulty, practiceToken, searchParams],
  );
  const hostContextRef = useRef(hostContext);
  hostContextRef.current = hostContext;
  const blockedReason = baseAdapter.blockedReason?.(hostContext, todayIso()) ?? null;

  const storageKey = useMemo(() => {
    const custom = baseAdapter.storageKey?.(hostContext);
    if (custom) return custom;
    if (mode === 'archive' && date) return playStateKey(game, `archive:${date}`);
    if (mode === 'practice' && practiceToken) {
      return playStateKey(game, `practice:${practiceToken}`);
    }
    if (mode === 'daily' && date) return dailyPlayStateKey(game, date, difficulty);
    return playStateKey(game, mode);
  }, [baseAdapter, hostContext, game, mode, date, practiceToken, difficulty]);

  // Pinned dailies move to the new UTC day only when the adapter allows it.
  useEffect(() => {
    if (mode !== 'daily' || !baseAdapter.pinDailyDate) return;
    const roll = () => {
      const today = todayIso();
      setPinnedToday((previous) =>
        previous === today || !(adapterRef.current.canRollDate?.(playStateRef.current) ?? true)
          ? previous
          : today,
      );
    };
    roll();
    const timer = window.setInterval(roll, 30_000);
    document.addEventListener('visibilitychange', roll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', roll);
    };
  }, [mode, baseAdapter]);

  useEffect(() => {
    const query = searchParams.get('difficulty');
    if (query) {
      setDifficulty(baseAdapter.defaultDifficulty(query));
      return;
    }
    try {
      const saved = localStorage.getItem(`encore:last-difficulty:${game}`);
      if (saved) {
        setDifficulty(baseAdapter.defaultDifficulty(saved));
        return;
      }
    } catch {
      /* ignore */
    }
    setDifficulty(baseAdapter.defaultDifficulty(null));
  }, [baseAdapter, searchParams, game]);

  // Clear in-memory play as soon as the storage identity changes so the save
  // effect cannot write the previous puzzle/timer under the new key (catalogue Next).
  useEffect(() => {
    activeStorageKeyRef.current = null;
    playStartRef.current = null;
    wallStartRef.current = null;
    setPuzzle(null);
    setPlayState(null);
    playStateRef.current = null;
    playIdRef.current = null;
    setElapsedMs(0);
    elapsedRef.current = 0;
    setHintsUsed(0);
    hintsUsedRef.current = 0;
    moveCountRef.current = 0;
    setDeadEndMsg(null);
    setReplayPath(null);
    setVictoryOpen(false);
    setCelebrating(false);
    setShowSolution(false);
    setRunning(true);
    setRejectReason(null);
    setThemeNote(null);
  }, [storageKey]);

  useEffect(() => {
    let cancelled = false;
    ensureSession()
      .then((session) => {
        if (!cancelled) {
          sessionReadyRef.current = true;
          setSessionReady(true);
          setAccountsEnabled(session.accountsEnabled);
        }
      })
      .catch(() => {
        if (!cancelled) {
          sessionReadyRef.current = false;
          setSessionReady(false);
          setAccountsEnabled(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!sessionReady || !game) return;
    let cancelled = false;
    fetchStats(game)
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [sessionReady, game]);

  useEffect(() => {
    if (!accountsEnabled) {
      setAuthUser(null);
      return;
    }
    let cancelled = false;
    void getAuthUser()
      .then((user) => {
        if (!cancelled) setAuthUser(user);
      })
      .catch(() => {
        if (!cancelled) setAuthUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [accountsEnabled, victoryOpen]);

  useEffect(() => {
    let cancelled = false;
    setBetaReady(false);
    void fetchBetaAccess()
      .then((b) => {
        if (!cancelled) {
          setIsBetaTester(b.isBetaTester);
          setBetaReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsBetaTester(false);
          setBetaReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [game]);

  const catalogLocked = betaReady && !isCatalogGameAccessible(game, isBetaTester);

  useEffect(() => {
    if (!betaReady || catalogLocked) return;
    let cancelled = false;
    loadGameModule(game)
      .then(async (mod) => {
        const full = await loadHostAdapter(game);
        if (!cancelled) {
          setLoadedAdapter({ game, adapter: full });
          setGameModule(mod);
        }
        return loadGameBoard(game);
      })
      .then((Board) => {
        if (!cancelled) setBoardComponent(() => Board);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unknown game');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [game, betaReady, catalogLocked]);

  useEffect(() => {
    if (!betaReady || catalogLocked || blockedReason) return;
    if (!BoardComponent || !gameModule || !adapterReady || !isKnownGame(game)) return;

    const mod = gameModule;
    const host = adapterRef.current;
    const ctx = hostContextRef.current;
    let cancelled = false;
    const client = new WebWorkerClient(new GenerateWorker());
    workerRef.current = client;

    async function init() {
      setLoading(true);
      setError(null);
      setSolution(null);
      playIdRef.current = null;
      setVictoryOpen(false);
      setCelebrating(false);

      let saved = await loadPlayState<PersistedState>(storageKey);
      let adoptedFrom: string | null = null;
      if (!saved && !cancelled) {
        for (const key of host.fallbackKeys?.(ctx) ?? []) {
          const candidate = await loadPlayState<PersistedState>(key);
          if (
            candidate &&
            (!isGridFamily || candidate.difficulty === difficulty) &&
            (host.adoptFallback?.(candidate) ?? true)
          ) {
            saved = candidate;
            adoptedFrom = key;
            break;
          }
        }
      }
      if (saved && !cancelled) {
        const ok = host.validateSaved(saved);
        if (
          ok &&
          (!isGridFamily || saved.difficulty === difficulty) &&
          isCurrentDatedSave(saved, date, saved.difficulty || difficulty, {
            requireDate: mode === 'daily',
          })
        ) {
          const restored = host.prepareState
            ? host.prepareState(mod, saved.playState, { hardMode: hardModeRef.current, mode })
            : saved.playState;
          setPuzzle(saved.puzzle);
          setPlayState(restored);
          playStateRef.current = restored;
          const counts = host.counters?.(restored);
          if (counts) {
            moveCountRef.current = counts.moves;
            hintsUsedRef.current = counts.hints;
            setHintsUsed(counts.hints);
          }
          setDifficulty(saved.difficulty);
          setElapsedMs(saved.elapsedMs);
          elapsedRef.current = saved.elapsedMs;
          const alreadySolved = mod.isSolved(saved.playState);
          const alreadyFailed = Boolean(mod.isFailed?.(saved.playState));
          const started = host.playStarted?.(restored) ?? true;
          setRunning(!alreadySolved && !alreadyFailed);
          setVictoryOpen(!host.ownsResult && (alreadySolved || alreadyFailed));
          setSolution(mod.solve(saved.puzzle, 1)[0] ?? null);
          activeStorageKeyRef.current = storageKey;
          // Soft-fetch theme note for restored Glyph override dailies.
          if (isGlyphGameId(game) && (mode === 'daily' || mode === 'archive') && date) {
            void fetchDailyOverride(game, mode, date, saved.difficulty || difficulty).then(
              (override) => {
                if (!cancelled) setThemeNote(override?.note ?? null);
              },
            );
          }
          if (adoptedFrom) void clearPlayStateSynced(adoptedFrom);
          if (host.wallClock && started) wallStartRef.current = Date.now() - saved.elapsedMs;
          setLoading(false);
          if (!alreadySolved && started && sessionReadyRef.current) {
            try {
              const play = await startPlay({
                gameId: game,
                mode,
                difficulty: (saved.difficulty || difficulty) as 'easy' | 'medium' | 'hard',
                ...(date ? { date } : {}),
                seed: practiceToken ?? crypto.randomUUID(),
              });
              if (!cancelled) {
                playIdRef.current = play.id;
                track('play.start', {
                  playId: play.id,
                  gameId: game,
                  mode,
                  difficulty: saved.difficulty || difficulty,
                  resumed: true,
                });
              }
            } catch {
              // Play recording requires DATABASE_URL - local puzzle still works
            }
          }
          return;
        }
        if (!adoptedFrom) await clearPlayStateSynced(storageKey);
      }

      try {
        const token = practiceToken ?? practiceSeedParam ?? crypto.randomUUID();
        const custom = host.loadPuzzle
          ? await host.loadPuzzle({
              ...ctx,
              mod,
              token,
              generate: (request) => client.generate({ ...request, gameId: game }),
            })
          : null;
        const result =
          custom ??
          (await client.generate({
            seed: token,
            difficulty,
            mode,
            gameId: game,
            ...(date ? { date } : {}),
          }));
        if (cancelled) return;
        const p = result.puzzle;
        let state = mod.init(p);
        if (host.prepareState) {
          state = host.prepareState(mod, state, {
            hardMode: hardModeRef.current,
            mode,
          }) as typeof state;
        }
        setPuzzle(p);
        setPlayState(state);
        playStateRef.current = state;
        setSolution(result.solution ?? mod.solve(p, 1)[0] ?? null);
        const note =
          typeof custom?.note === 'string' && custom.note.trim() ? custom.note.trim() : null;
        setThemeNote(note);
        setRunning(true);
        setElapsedMs(0);
        elapsedRef.current = 0;
        setHintsUsed(0);
        hintsUsedRef.current = 0;
        moveCountRef.current = 0;
        setDeadEndMsg(null);
        setReplayPath(null);
        activeStorageKeyRef.current = storageKey;
        if (
          mode === 'practice' &&
          !practiceToken &&
          !practiceSeedParam &&
          typeof window !== 'undefined'
        ) {
          const url = new URL(window.location.href);
          url.searchParams.set('seed', token);
          url.searchParams.set('difficulty', difficulty);
          window.history.replaceState({}, '', url.toString());
        }
        if (sessionReadyRef.current && (host.playStarted?.(state) ?? true)) {
          try {
            const play = await startPlay({
              gameId: game,
              mode,
              difficulty: difficulty as 'easy' | 'medium' | 'hard',
              ...(date ? { date } : {}),
              seed: token,
            });
            playIdRef.current = play.id;
            track('play.start', {
              playId: play.id,
              gameId: game,
              mode,
              difficulty,
            });
          } catch {
            // Play recording requires DATABASE_URL - local puzzle still works
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Load failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
      client.terminate();
    };
  }, [
    BoardComponent,
    gameModule,
    game,
    mode,
    date,
    difficulty,
    storageKey,
    generationEpoch,
    practiceToken,
    practiceSeedParam,
    betaReady,
    catalogLocked,
    blockedReason,
    adapterReady,
    isGridFamily,
  ]);

  useEffect(() => {
    if (loading || !puzzle || !playState) return;
    if (activeStorageKeyRef.current !== storageKey) return;
    const payload = persistedBoardState(
      puzzle,
      playState,
      difficulty,
      elapsedMs,
      date,
      mode,
      game,
      practiceToken,
    );
    void savePlayState(storageKey, payload);
  }, [
    puzzle,
    playState,
    difficulty,
    elapsedMs,
    storageKey,
    loading,
    date,
    mode,
    game,
    practiceToken,
  ]);

  // Server upload only on board/progress changes - not every timer tick (rate-limit safe).
  useEffect(() => {
    if (loading || !puzzle || !playState) return;
    if (activeStorageKeyRef.current !== storageKey) return;
    schedulePlayStateUpload(
      storageKey,
      persistedBoardState(
        puzzle,
        playState,
        difficulty,
        elapsedRef.current,
        date,
        mode,
        game,
        practiceToken,
      ),
      computePlayProgressScore(game, playState),
    );
  }, [puzzle, playState, difficulty, storageKey, loading, game, date, mode, practiceToken]);

  const sfxOptions = useMemo(
    () => ({
      enabled: gamePrefs.soundsEnabled,
      volume: gamePrefs.volume,
      tone: gamePrefs.tone,
    }),
    [gamePrefs.soundsEnabled, gamePrefs.volume, gamePrefs.tone],
  );

  const applyMove = useCallback(
    (move: unknown): boolean => {
      const mod = gameModuleRef.current;
      const current = playStateRef.current;
      if (!current || !mod || (isGridFamily && mod.isSolved(current))) return false;
      const host = adapterRef.current;
      const result = mod.applyMove(current, move);
      const m = move as { type?: string };
      if (!result.valid) {
        vibrate([20, 40, 20], gamePrefs.haptics);
        if (gamePrefs.illegalShake) setShakeToken((t) => t + 1);
        playGameSfx('illegal', {
          enabled: gamePrefs.soundsEnabled,
          volume: gamePrefs.volume,
          tone: gamePrefs.tone,
        });
        const reason = host.rejectReason?.(result.reason);
        if (reason) setRejectReason(reason);
        return false;
      }
      if (result.state === current) return true;
      playStateRef.current = result.state;
      setPlayState(result.state);
      const counts = host.counters?.(result.state);
      if (counts) {
        moveCountRef.current = counts.moves;
        hintsUsedRef.current = counts.hints;
        setHintsUsed(counts.hints);
      }
      if (host.rejectReason) setRejectReason(null);
      const sfx = host.moveSfx?.(m, result.solved);
      if (sfx) {
        playGameSfx(sfx, {
          enabled: gamePrefs.soundsEnabled,
          volume: gamePrefs.volume,
          tone: gamePrefs.tone,
        });
      }
      if (m.type === 'extend' || m.type === 'setRect' || m.type === 'submit') {
        moveCountRef.current += 1;
      }
      // Attempts that start after load (Summit's Start battle) are recorded now.
      if (host.playStarted && !host.playStarted(current) && host.playStarted(result.state)) {
        if (host.wallClock) wallStartRef.current = Date.now();
        if (sessionReadyRef.current && !playIdRef.current) {
          const seed = practiceTokenRef.current ?? crypto.randomUUID();
          playStartRef.current = startPlay({
            gameId: game,
            mode,
            difficulty: difficulty as 'easy' | 'medium' | 'hard',
            ...(date ? { date } : {}),
            seed,
          })
            .then((play) => {
              playIdRef.current = play.id;
              track('play.start', { playId: play.id, gameId: game, mode, difficulty });
              return play.id;
            })
            .catch(() => null);
        }
      }
      if (host.wallClock && wallStartRef.current !== null) {
        elapsedRef.current = Math.max(0, Date.now() - wallStartRef.current);
        setElapsedMs(elapsedRef.current);
      }
      const extras = result.solved || result.failed ? host.completionExtras?.(result.state) : null;
      if (game === 'stitch' && playIdRef.current) {
        const stitch = result.state as StitchPlayState;
        const cols = stitch.puzzle.cols;
        const path = stitch.path ?? [];
        if (path.length > 0 && path.length % 5 === 0) {
          void trackPlayPath(
            playIdRef.current,
            path.map((cell) => ({ r: Math.floor(cell / cols), c: cell % cols })),
          );
        }
      }
      if (result.solved) {
        setRunning(false);
        // Boards that own their result UI (Summit) show it themselves.
        if (!host.ownsResult) {
          if (gamePrefs.celebration) setCelebrating(true);
          setVictoryOpen(true);
        }
        setDeadEndMsg(null);
        if (game === 'stitch') {
          const stitch = result.state as StitchPlayState;
          setReplayPath([...stitch.path]);
        }
        vibrate(50, gamePrefs.haptics);
        playGameSfx('solve', {
          enabled: gamePrefs.soundsEnabled,
          volume: gamePrefs.volume,
          tone: gamePrefs.tone,
        });
        window.setTimeout(() => setCelebrating(false), 1200);
        const token = practiceTokenRef.current;
        if (token && host.catalogue) {
          const catalogueBestScore =
            typeof extras?.catalogueBestScore === 'number' ? extras.catalogueBestScore : undefined;
          void markCatalogueCompleted(
            game,
            catalogueVersionForGame(game),
            token,
            elapsedRef.current,
            catalogueBestScore,
          ).catch(() => undefined);
        }
        void (playStartRef.current ?? Promise.resolve(playIdRef.current)).then((pid) => {
          if (!pid) return;
          if (game === 'stitch') {
            const stitch = result.state as StitchPlayState;
            const cols = stitch.puzzle.cols;
            const path = stitch.path ?? [];
            void trackPlayPath(
              pid,
              path.map((cell) => ({ r: Math.floor(cell / cols), c: cell % cols })),
            );
          }
          track('play.complete', {
            playId: pid,
            gameId: game,
            mode,
            elapsedMs: elapsedRef.current,
            moves: moveCountRef.current,
            hintsUsed: hintsUsedRef.current,
          });
          void completePlay({
            playId: pid,
            status: 'completed',
            elapsedMs: Math.round(elapsedRef.current),
            moves: moveCountRef.current,
            hintsUsed: hintsUsedRef.current,
            ...extras,
          })
            .then(async () => {
              const next = await fetchStats(game);
              setStats(next);
              if (accountsEnabled) {
                const curatedToken =
                  mode === 'practice' &&
                  practiceTokenRef.current &&
                  isCuratedCatalogueToken(practiceTokenRef.current)
                    ? practiceTokenRef.current
                    : null;
                if (mode === 'daily' || curatedToken) {
                  try {
                    const profile = await fetchLeaderboardProfile();
                    setLeaderboardOptIn(profile.optIn);
                    if (profile.optIn) {
                      const me = await fetchMyLeaderboardEntry(
                        curatedToken
                          ? {
                              gameId: game,
                              board: 'catalogue',
                              token: curatedToken,
                              catalogVersion: catalogueVersionForGame(game),
                              difficulty:
                                difficulty === 'easy' ||
                                difficulty === 'medium' ||
                                difficulty === 'hard'
                                  ? difficulty
                                  : 'easy',
                            }
                          : {
                              gameId: game,
                              board: 'daily',
                              difficulty:
                                difficulty === 'easy' ||
                                difficulty === 'medium' ||
                                difficulty === 'hard'
                                  ? difficulty
                                  : 'easy',
                              ...(date ? { date } : {}),
                            },
                      );
                      setLeaderboardRank(me.viewerRank);
                    } else {
                      setLeaderboardRank(null);
                    }
                  } catch {
                    setLeaderboardRank(null);
                    setLeaderboardOptIn(null);
                  }
                }
              }
            })
            .catch(() => undefined);
        });
      } else if (result.failed) {
        setRunning(false);
        if (!host.ownsResult) setVictoryOpen(true);
        setDeadEndMsg(null);
        void (playStartRef.current ?? Promise.resolve(playIdRef.current)).then((pid) => {
          if (!pid) return;
          track('play.complete', {
            playId: pid,
            gameId: game,
            mode,
            elapsedMs: elapsedRef.current,
            moves: moveCountRef.current,
            hintsUsed: hintsUsedRef.current,
          });
          void completePlay({
            playId: pid,
            status: 'failed',
            elapsedMs: Math.round(elapsedRef.current),
            moves: moveCountRef.current,
            hintsUsed: hintsUsedRef.current,
            ...extras,
          })
            .then(async () => {
              const next = await fetchStats(game);
              setStats(next);
            })
            .catch(() => undefined);
        });
      } else if (game === 'stitch') {
        const stitch = result.state as StitchPlayState;
        if (gamePrefs.coachHints && legalExtends(stitch).length === 0 && stitch.path.length > 1) {
          setDeadEndMsg('No moves left - try Undo.');
        } else {
          setDeadEndMsg(null);
        }
      } else if (game === 'weave') {
        const weave = result.state as WeavePlayState;
        if (
          gamePrefs.coachHints &&
          wendLegalExtends(weave).length === 0 &&
          weave.activePath.length > 0
        ) {
          setDeadEndMsg('No moves left - try Undo or reset the word.');
        } else {
          setDeadEndMsg(null);
        }
      }
      return true;
    },
    [game, mode, gamePrefs, accountsEnabled, difficulty, date, isGridFamily],
  );

  const onUndo = useCallback(() => {
    const mod = gameModuleRef.current;
    const current = playStateRef.current;
    if (!current || !mod || (isGridFamily && mod.isSolved(current))) return;
    if (game === 'stub') {
      const stub = current as StubPlayState;
      if (stub.guesses.length === 0) return;
      const next = { ...stub, guesses: stub.guesses.slice(0, -1), solved: false };
      playStateRef.current = next;
      setPlayState(next);
      setRunning(true);
      return;
    }
    if (game === 'stitch' || game === 'weave') {
      const result = mod.applyMove(current, { type: 'backtrack' });
      if (result.valid) {
        playStateRef.current = result.state;
        setPlayState(result.state);
        setRunning(true);
        playGameSfx('undo', {
          enabled: gamePrefs.soundsEnabled,
          volume: gamePrefs.volume,
          tone: gamePrefs.tone,
        });
      }
      return;
    }
    if (isGlyphGameId(game)) {
      const result = mod.applyMove(current, { type: 'backspace' });
      if (result.valid) {
        playStateRef.current = result.state;
        setPlayState(result.state);
        playGameSfx('undo', {
          enabled: gamePrefs.soundsEnabled,
          volume: gamePrefs.volume,
          tone: gamePrefs.tone,
        });
      }
      return;
    }
    if (game === 'quilt' || game === 'lattice' || isBetaGrid(game)) {
      const result = mod.applyMove(current, { type: 'undo' });
      if (result.valid) {
        playStateRef.current = result.state;
        setPlayState(result.state);
        setRunning(true);
        playGameSfx('undo', {
          enabled: gamePrefs.soundsEnabled,
          volume: gamePrefs.volume,
          tone: gamePrefs.tone,
        });
      }
    }
  }, [game, gamePrefs.soundsEnabled, gamePrefs.tone, gamePrefs.volume, isGridFamily]);

  const onReset = useCallback(() => {
    if (!puzzle || !gameModule) return;
    let next =
      game === 'stitch' ||
      game === 'weave' ||
      game === 'quilt' ||
      game === 'lattice' ||
      isBetaGrid(game) ||
      isGlyphGameId(game)
        ? gameModule.applyMove(gameModule.init(puzzle), { type: 'reset' }).state
        : gameModule.init(puzzle);
    if (adapter.prepareState) {
      next = adapter.prepareState(gameModule, next, { hardMode: gamePrefs.hardMode, mode });
    }
    playStateRef.current = next;
    setPlayState(next);
    setRunning(true);
    setElapsedMs(0);
    elapsedRef.current = 0;
    setVictoryOpen(false);
    setCelebrating(false);
    setRejectReason(null);
    const counts = adapter.counters?.(next);
    if (counts) {
      moveCountRef.current = counts.moves;
      hintsUsedRef.current = counts.hints;
      setHintsUsed(counts.hints);
    }
  }, [puzzle, gameModule, game, gamePrefs.hardMode, adapter, mode]);

  const onPlayAgain = useCallback(async () => {
    setVictoryOpen(false);
    setCelebrating(false);
    setLeaderboardRank(null);
    setLeaderboardOptIn(null);
    await clearPlayStateSynced(storageKey);
    setPuzzle(null);
    setPlayState(null);
    playStateRef.current = null;
    playIdRef.current = null;
    setElapsedMs(0);
    elapsedRef.current = 0;
    setGenerationEpoch((e) => e + 1);
  }, [storageKey]);

  const goToPractice = useCallback(
    (token: string, nextDifficulty: string) => {
      setVictoryOpen(false);
      setCelebrating(false);
      navigate(
        `/${game}/practice?token=${encodeURIComponent(token)}&difficulty=${encodeURIComponent(nextDifficulty)}`,
      );
    },
    [game, navigate],
  );

  const onNext = useCallback(async () => {
    if (!adapter.catalogue || nextBusy) return;
    setNextBusy(true);
    try {
      const token = practiceTokenRef.current;
      const diff = (
        difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard'
          ? difficulty
          : 'medium'
      ) as 'easy' | 'medium' | 'hard';
      if (adapter.nextIsRandomPractice?.(hostContext)) {
        goToPractice(crypto.randomUUID(), diff);
        return;
      }

      const { fetchEntitlement } = await import('../lib/billing-api.js');
      const entitlement = await fetchEntitlement().catch(() => null);
      const allowBonus = Boolean(entitlement?.entitled);

      if (token) {
        const next = await findNextCataloguePlay(game, token, diff, { allowBonus });
        if (next) {
          goToPractice(next.token, next.difficulty);
          return;
        }
        navigate(allowBonus ? `/${game}/catalogue` : '/premium');
        return;
      }

      if (mode === 'practice') {
        goToPractice(crypto.randomUUID(), diff);
        return;
      }

      // Daily / archive → jump into catalogue queue
      const next = await findNextCataloguePlay(game, '', diff, { allowBonus });
      if (next) {
        goToPractice(next.token, next.difficulty);
        return;
      }
      navigate(allowBonus ? `/${game}/catalogue` : '/premium');
    } catch {
      navigate(`/${game}/catalogue`);
    } finally {
      setNextBusy(false);
    }
  }, [adapter, hostContext, difficulty, game, goToPractice, mode, navigate, nextBusy]);

  const onSaveProgress = useCallback(async (email: string) => {
    await signInWithMagicLink(email);
  }, []);

  const onHint = useCallback(() => {
    const mod = gameModuleRef.current;
    const current = playStateRef.current;
    if (!current || !mod) return;
    unlockGameSfx();
    const hint = mod.hint(current);
    if (hint) {
      hintsUsedRef.current += 1;
      setHintsUsed(hintsUsedRef.current);
      if (gamePrefs.coachHints) setDeadEndMsg(hint.reason);
      playGameSfx('hint', {
        enabled: gamePrefs.soundsEnabled,
        volume: gamePrefs.volume,
        tone: gamePrefs.tone,
      });
      applyMove(hint.move);
    }
  }, [applyMove, gamePrefs.coachHints, gamePrefs.soundsEnabled, gamePrefs.tone, gamePrefs.volume]);

  const requestHint = useCallback(() => {
    let skip = false;
    try {
      skip = localStorage.getItem(`encore:hint-confirm:${game}`) === 'skip';
    } catch {
      skip = false;
    }
    if (skip) {
      onHint();
      return;
    }
    setHintAsk(true);
  }, [game, onHint]);

  const onDifficultyChange = useCallback(
    (next: string) => {
      if (next === difficulty) return;
      const handled = adapter.difficultyChange?.(next, hostContext) ?? null;
      if (handled && handled !== 'query') {
        navigate(handled.navigate);
        return;
      }
      if (handled === 'query') {
        try {
          localStorage.setItem(`encore:last-difficulty:${game}`, next);
        } catch {
          /* ignore */
        }
        setSearchParams((previous) => {
          const updated = new URLSearchParams(previous);
          updated.set('difficulty', next);
          return updated;
        });
        return;
      }
      setDifficulty(next);
      if (isGridFamily) {
        setSearchParams((previous) => {
          const updated = new URLSearchParams(previous);
          updated.set('difficulty', next);
          return updated;
        });
      }
      try {
        localStorage.setItem(`encore:last-difficulty:${game}`, next);
      } catch {
        /* ignore */
      }
    },
    [adapter, hostContext, difficulty, game, navigate, setSearchParams, isGridFamily],
  );

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const solved = playState && gameModule ? gameModule.isSolved(playState) : false;

  const shareText = useMemo(() => {
    if (!playState || !adapter.shareText) return undefined;
    return adapter.shareText({
      ...hostContext,
      playState,
      solved,
      elapsedMs: elapsedRef.current || elapsedMs,
      hintsUsed,
      currentStreak: stats?.currentStreak ?? 0,
    });
  }, [adapter, hostContext, playState, solved, elapsedMs, stats?.currentStreak, hintsUsed]);

  useEffect(() => {
    if (!isPathShell || isGlyph || isTaxonomy || isAtlas || isPokeguess || solved) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('[aria-modal="true"]')
      )
        return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === '?') {
        e.preventDefault();
        setHelpOpen(true);
        playUiClick(gamePrefs.soundsEnabled);
      } else if (!isWeave && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        requestHint();
      } else if (!isWeave && (e.key === 'u' || e.key === 'U')) {
        e.preventDefault();
        onUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    isPathShell,
    isWeave,
    isGlyph,
    isTaxonomy,
    isAtlas,
    isPokeguess,
    solved,
    requestHint,
    onUndo,
    gamePrefs.soundsEnabled,
  ]);

  useEffect(() => {
    try {
      setShowTimer(localStorage.getItem(TIMER_KEY) === '1');
    } catch {
      setShowTimer(false);
    }
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (!tabHidden) setShownMs(elapsedMs);
  }, [elapsedMs, tabHidden]);

  useEffect(() => {
    if (!gameModule) return;
    const kind = mode === 'daily' ? 'Daily' : mode === 'archive' ? 'Archive' : 'Practice';
    const previous = document.title;
    document.title = formatEncoreTitle(gameModule.displayName, kind);
    return () => {
      document.title = previous;
    };
  }, [gameModule, mode]);

  useEffect(() => {
    if (!victoryOpen) return;
    const apply = () => {
      const title = document.querySelector('.encore-sheet--victory .encore-sheet__title');
      if (!title) return;
      const failedNow = Boolean(gameModuleRef.current?.isFailed?.(playStateRef.current));
      const next = failedNow
        ? 'Next time'
        : mode === 'practice'
          ? 'Practice clear'
          : mode === 'archive'
            ? 'Archive clear'
            : 'Daily clear';
      if (title.textContent !== next) title.textContent = next;
    };
    apply();
    const id = window.setInterval(apply, 400);
    return () => window.clearInterval(id);
  }, [victoryOpen, mode]);

  useEffect(() => {
    if (!gameModule || loading) return;
    rememberRecent({
      gameId: game,
      name: gameModule.displayName,
      href: window.location.pathname + window.location.search,
      label: mode === 'daily' ? 'Today' : mode === 'archive' ? 'Archive' : 'Practice',
      finished: Boolean(solved),
      at: Date.now(),
    });
  }, [game, gameModule, loading, mode, solved]);

  useEffect(() => {
    if (!solved || !gameModule) return;
    const key = `encore:bests:${game}`;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      raw = null;
    }
    const prev = readJson<PersonalBests>(raw, emptyBests());
    const guesses =
      playState &&
      typeof playState === 'object' &&
      Array.isArray((playState as { guesses?: unknown }).guesses)
        ? (playState as { guesses: unknown[] }).guesses.length
        : null;
    const next = foldPersonalBest(prev, {
      timeMs: elapsedRef.current || elapsedMs,
      guesses,
      hints: hintsUsedRef.current,
    });
    setBests(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    if (mode === 'daily' && date) {
      const toastKey = `encore:tomorrow:${game}:${date}`;
      try {
        if (localStorage.getItem(toastKey) !== '1') {
          localStorage.setItem(toastKey, '1');
          setTomorrowNote(true);
        }
      } catch {
        setTomorrowNote(true);
      }
    }
    const streak = stats?.currentStreak ?? 0;
    if (streak === 7 || streak === 30) {
      const markKey = `encore:streak-milestone:${game}:${streak}`;
      try {
        if (localStorage.getItem(markKey) !== '1') {
          localStorage.setItem(markKey, '1');
          setMilestone(streak);
          playUiClick(gamePrefs.soundsEnabled);
        }
      } catch {
        setMilestone(streak);
      }
    }
  }, [
    solved,
    game,
    gameModule,
    mode,
    date,
    elapsedMs,
    playState,
    stats?.currentStreak,
    gamePrefs.soundsEnabled,
  ]);

  const modeNav = (
    <div
      className="play-nav__modes encore-enter encore-enter-delay-1"
      role="navigation"
      aria-label="Game modes"
    >
      <Link
        to={`/${game}`}
        className={`play-nav__mode encore-focus-ring${mode === 'daily' ? ' play-nav__mode--active' : ''}`}
        aria-current={mode === 'daily' ? 'page' : undefined}
      >
        Today
      </Link>
      <Link
        to={`/${game}/practice`}
        className={`play-nav__mode encore-focus-ring${mode === 'practice' && !practiceToken ? ' play-nav__mode--active' : ''}`}
        aria-current={mode === 'practice' && !practiceToken ? 'page' : undefined}
        onClick={(event) => {
          if (
            mode === 'practice' &&
            playState &&
            !solved &&
            undoDepth(game, playState) > 0 &&
            !window.confirm('This practice board is unfinished. Start another?')
          ) {
            event.preventDefault();
          }
        }}
      >
        Practice
      </Link>
      <Link
        to={`/${game}/catalogue`}
        className={`play-nav__mode encore-focus-ring${practiceToken ? ' play-nav__mode--active' : ''}`}
      >
        Catalogue
      </Link>
      <Link
        to={`/${game}/archive`}
        className={`play-nav__mode encore-focus-ring${mode === 'archive' ? ' play-nav__mode--active' : ''}`}
        aria-current={mode === 'archive' ? 'page' : undefined}
      >
        Archive
      </Link>
      {mode === 'practice' && practiceToken && isCuratedCatalogueToken(practiceToken) ? (
        <Link
          to={`/${game}/leaderboard?board=catalogue&token=${encodeURIComponent(practiceToken)}&catalogVersion=${encodeURIComponent(catalogueVersionForGame(game))}&difficulty=${encodeURIComponent(difficulty)}`}
          className="play-nav__mode encore-focus-ring"
        >
          Ranks
        </Link>
      ) : (
        <Link to={`/${game}/leaderboard`} className="play-nav__mode encore-focus-ring">
          Board
        </Link>
      )}
      <Link
        to={`/${game}/settings?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`}
        className="play-nav__mode encore-focus-ring"
      >
        Settings
      </Link>
    </div>
  );

  if (!isKnownGame(game)) {
    if (game === 'stub') {
      return (
        <p className="p-8 encore-enter--soft">
          Stub is not available in production.{' '}
          <Link to="/" className="encore-focus-ring">
            Back home
          </Link>
        </p>
      );
    }
    return <UnknownGame id={game} />;
  }

  if (catalogLocked) {
    return <BetaLockedNotice />;
  }

  if (blockedReason) {
    if (isSummitGameId(game) && mode !== 'archive') {
      const today = utcTodayIso();
      return (
        <SummitOffDay
          gameId={game}
          date={routeDate && /^\d{4}-\d{2}-\d{2}$/.test(routeDate) ? routeDate : today}
          today={today}
          reason={blockedReason}
        />
      );
    }
    return (
      <div className="p-8 space-y-3 encore-enter--soft">
        <p role="alert">{blockedReason}</p>
        <p className="flex flex-wrap gap-4">
          <Link to={`/${game}`} className="encore-focus-ring underline">
            Play today
          </Link>
          <Link to={`/${game}/archive`} className="encore-focus-ring underline">
            Back to the archive
          </Link>
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 space-y-3 encore-enter--soft">
        <div className="feedback-fallback">
          <FeedbackButton gameId={game} />
        </div>
        <p className="text-[var(--encore-danger)]">{error}</p>
        <Link to="/" className="text-[var(--encore-accent)] underline">
          Back to Encore
        </Link>
      </div>
    );
  }

  if (loading || !BoardComponent || !gameModule || !puzzle || !playState) {
    return (
      <div>
        <div className="feedback-fallback">
          <FeedbackButton gameId={game} />
        </div>
        <p className="p-8 encore-enter--soft" role="status">
          {isStitch
            ? 'Generating Stitch…'
            : isWeave
              ? 'Generating Weave…'
              : isQuilt
                ? 'Generating Quilt…'
                : isLattice
                  ? 'Generating Lattice…'
                  : isPolar
                    ? 'Generating Polar…'
                    : isCrest
                      ? 'Generating Crest…'
                      : isRung
                        ? 'Generating Rung…'
                        : isNeedle
                          ? 'Generating Needle…'
                          : isMeld
                            ? 'Generating Meld…'
                            : isGlyph
                              ? 'Generating Glyph…'
                              : 'Loading puzzle…'}
        </p>
      </div>
    );
  }

  const Board = BoardComponent;

  if (isSummitGameId(game)) {
    return (
      <div className="encore-shell summit-shell">
        <a className="shell-day-skip encore-focus-ring" href="#play-board">
          Skip to board
        </a>
        <header className="encore-shell__header">
          <div className="encore-shell__left">
            <BrandHomeLink
              back
              className="encore-shell__back encore-focus-ring encore-enter--soft"
            />
            <h1 className="encore-shell__title encore-enter--brand">{gameModule.displayName}</h1>
            {modeNav}
          </div>
          <div className="encore-shell__right encore-enter encore-enter-delay-2">
            <StreakBadge count={stats?.currentStreak ?? 0} />
            <FeedbackButton
              gameId={game}
              puzzle={{ difficulty, mode, generatorVersion: gameModule.generatorVersion, date }}
            />
            <Link
              to={`/${game}/settings`}
              className="encore-shell__settings encore-focus-ring"
              aria-label={`${gameModule.displayName} settings`}
            >
              Settings
            </Link>
          </div>
        </header>
        <ShellChrome />
        {accountsEnabled && !authUser ? (
          <p className="shell-day-guest">Progress stays on this browser until you sign in.</p>
        ) : null}
        <main className="encore-shell__main encore-shell__main--summit">
          <SummitTierPicker
            value={difficulty}
            options={gameModule.difficulties}
            onChange={onDifficultyChange}
          />
          <div
            id="play-board"
            className="encore-shell__panel encore-shell__panel--summit encore-enter encore-enter-delay-3"
          >
            <Suspense fallback={<p role="status">Loading battle…</p>}>
              <Board
                puzzle={puzzle}
                playState={playState}
                onMove={applyMove}
                onUndo={onUndo}
                solved={solved}
                gameId={game}
                mode={mode}
                date={date ?? null}
                onPlayAgain={() => void onPlayAgain()}
              />
            </Suspense>
          </div>
        </main>
      </div>
    );
  }

  const showNext = adapter.catalogue;
  const shellName = isParlance
    ? 'Parlance'
    : isStack
      ? 'Stack'
      : isAtlas
        ? atlasDisplayName(game)
        : isGrove
          ? 'Grove'
          : isKinship
            ? 'Kinship'
            : isWeave
              ? 'Weave'
              : isQuilt
                ? 'Quilt'
                : isLattice
                  ? 'Lattice'
                  : isPolar
                    ? 'Polar'
                    : isCrest
                      ? 'Crest'
                      : isRung
                        ? 'Rung'
                        : isNeedle
                          ? 'Needle'
                          : isMeld
                            ? 'Meld'
                            : isGlyph
                              ? glyphGameName(game)
                              : isPokeguess
                                ? 'Guess that Pokémon'
                                : 'Stitch';
  /** Stitch/Quilt share encore-shell chrome; Weave has weave-shell. */
  const shellPrefix = isWeave ? 'weave' : 'encore';
  const shellCss = isWeave
    ? weaveShellCssVars(gamePrefs)
    : isQuilt
      ? quiltShellCssVars(gamePrefs)
      : isGlyph
        ? glyphShellCssVars(gamePrefs)
        : stitchShellCssVars(gamePrefs);
  const shellData = isWeave
    ? weaveShellDataAttrs(gamePrefs)
    : isQuilt
      ? quiltShellDataAttrs(gamePrefs)
      : isGlyph
        ? glyphShellDataAttrs(gamePrefs)
        : stitchShellDataAttrs(gamePrefs);

  const curatedPlay =
    mode === 'practice' && practiceToken && isCuratedCatalogueToken(practiceToken);
  const cataloguePuzzleId =
    curatedPlay && practiceToken ? curatedCataloguePuzzleId(practiceToken) : null;
  const playModeLabel =
    mode === 'daily'
      ? 'Today'
      : mode === 'archive'
        ? 'Archive'
        : curatedPlay
          ? 'Catalogue'
          : 'Practice';
  const playDiffLabel =
    difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard' ? difficulty : 'easy';

  const glyphState = isGlyph && playState ? (playState as GlyphPlayState) : null;
  const victory = (
    <VictorySheet
      open={victoryOpen}
      elapsedMs={elapsedRef.current || elapsedMs}
      currentStreak={stats?.currentStreak ?? 0}
      maxStreak={stats?.maxStreak ?? 0}
      wins={stats?.wins ?? 0}
      bestTimeMs={stats?.bestTimeMs ?? null}
      {...(isGridFamily
        ? {
            summaryStats: [
              { label: 'Hints used', value: hintsUsed },
              { label: 'Daily streak', value: stats?.currentStreak ?? 0 },
            ],
            resultTitle:
              mode === 'daily'
                ? 'Daily clear'
                : mode === 'archive'
                  ? 'Archive clear'
                  : 'Practice clear',
          }
        : {})}
      {...(adapter.resultProps
        ? adapter.resultProps(playState, stats, { mode, gameId: game, date })
        : {})}
      shareUrl={shareUrl}
      playMode={mode}
      showSaveProgress={accountsEnabled}
      signedInAs={authUser?.email ?? authUser?.name ?? null}
      {...(accountsEnabled && !authUser ? { onSaveProgress } : {})}
      {...(leaderboardRank != null ? { leaderboardRank } : {})}
      {...(() => {
        const curatedToken =
          mode === 'practice' && practiceToken && isCuratedCatalogueToken(practiceToken)
            ? practiceToken
            : null;
        const onBoard = mode === 'daily' || Boolean(curatedToken);
        if (!onBoard) return {};
        if (authUser && leaderboardOptIn === false) {
          return {
            leaderboardCtaHref: '/account#leaderboard',
            leaderboardCtaLabel: 'Opt in to join the board',
          };
        }
        if (leaderboardRank != null && curatedToken) {
          return {
            leaderboardCtaHref: `/${game}/leaderboard?board=catalogue&token=${encodeURIComponent(curatedToken)}&catalogVersion=${encodeURIComponent(catalogueVersionForGame(game))}`,
            leaderboardCtaLabel: 'View puzzle board',
          };
        }
        if (mode === 'daily' && leaderboardRank != null) {
          return {
            leaderboardCtaHref: `/${game}/leaderboard`,
            leaderboardCtaLabel: 'View leaderboard',
          };
        }
        return {};
      })()}
      onClose={() => setVictoryOpen(false)}
      {...(!isGridFamily || !showNext ? { onPlayAgain: () => void onPlayAgain() } : {})}
      {...(showNext
        ? {
            onNext: () => void onNext(),
            nextLabel: nextBusy ? 'Loading…' : 'Next puzzle',
            nextDisabled: nextBusy,
          }
        : {})}
      onShare={() => {
        setVictoryOpen(false);
        setShareOpen(true);
      }}
    />
  );

  const failed = Boolean(playState && gameModule.isFailed?.(playState));
  const notedShare = shareText
    ? shareLocal
      ? `${shareText}\n${localTimeNote(
          new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
        )}`
      : shareText
    : '';
  const hostExtras = (
    <>
      {tomorrowNote ? (
        <p className="shell-day-toast" role="status">
          Coming back tomorrow keeps the streak going.
          <button
            type="button"
            className="encore-focus-ring"
            onClick={() => setTomorrowNote(false)}
          >
            OK
          </button>
        </p>
      ) : null}
      <HostSheet
        open={hintAsk}
        title="Use a hint?"
        label="Hint confirm"
        onClose={() => setHintAsk(false)}
      >
        <p>A hint is recorded on this result.</p>
        <label>
          <input
            type="checkbox"
            checked={hintRemember}
            onChange={(event) => setHintRemember(event.target.checked)}
          />{' '}
          Do not ask again for this game
        </label>
        <div className="shell-day-sheet__actions">
          <button
            type="button"
            className="encore-focus-ring"
            onClick={() => {
              if (hintRemember) {
                try {
                  localStorage.setItem(`encore:hint-confirm:${game}`, 'skip');
                } catch {
                  /* ignore */
                }
              }
              setHintAsk(false);
              onHint();
            }}
          >
            Use hint
          </button>
          <button type="button" className="encore-focus-ring" onClick={() => setHintAsk(false)}>
            Cancel
          </button>
        </div>
      </HostSheet>
      <HostSheet
        open={helpOpen}
        title="Keys"
        label="Keyboard help"
        onClose={() => setHelpOpen(false)}
      >
        <p>
          {isWeave
            ? 'Type adjacent letters. Backspace removes a letter, Escape clears the active path. Use the Hint button for help.'
            : 'U undo, H hint, question mark opens this list. Arrows and Enter move on path boards.'}
        </p>
        <button type="button" className="encore-focus-ring" onClick={() => setHelpOpen(false)}>
          Close
        </button>
      </HostSheet>
      <HostSheet
        open={milestone != null}
        title={`${milestone} day streak`}
        label="Streak milestone"
        onClose={() => setMilestone(null)}
      >
        <p>That is a {milestone} day daily streak on this game, saved on this browser.</p>
        <button type="button" className="encore-focus-ring" onClick={() => setMilestone(null)}>
          Close
        </button>
      </HostSheet>
      {!isGridFamily && (
        <SheetBridge open={victoryOpen}>
          <dl className="encore-sheet__stats">
            <div className="encore-sheet__stat">
              <dt className="encore-sheet__stat-label">Best guesses</dt>
              <dd className="encore-sheet__stat-value">{bests.fewestGuesses ?? '-'}</dd>
            </div>
            <div className="encore-sheet__stat">
              <dt className="encore-sheet__stat-label">Best time</dt>
              <dd className="encore-sheet__stat-value">{formatMsShort(bests.bestTimeMs)}</dd>
            </div>
            <div className="encore-sheet__stat">
              <dt className="encore-sheet__stat-label">Fewest hints</dt>
              <dd className="encore-sheet__stat-value">{bests.fewestHints ?? '-'}</dd>
            </div>
            <div className="encore-sheet__stat">
              <dt className="encore-sheet__stat-label">This hints</dt>
              <dd className="encore-sheet__stat-value">{hintsUsed}</dd>
            </div>
          </dl>
          <div className="shell-day-sheet__actions">
            <button
              type="button"
              className="encore-sheet__btn encore-focus-ring"
              onClick={() => {
                void navigator.clipboard
                  .writeText(isPokeguess ? notedShare : spoilerFreeShare(notedShare))
                  .catch(() => undefined);
              }}
            >
              Copy spoiler-free
            </button>
            <button
              type="button"
              className="encore-sheet__btn encore-focus-ring"
              onClick={() => {
                void navigator.clipboard.writeText(notedShare).catch(() => undefined);
              }}
            >
              Copy with path
            </button>
            {failed ? (
              <>
                <Link className="encore-sheet__btn encore-focus-ring" to={`/${game}/practice`}>
                  Practice
                </Link>
                <Link className="encore-sheet__btn encore-focus-ring" to={`/${game}/archive`}>
                  Archive
                </Link>
              </>
            ) : null}
          </div>
          <label>
            <input
              type="checkbox"
              checked={shareLocal}
              onChange={(event) => setShareLocal(event.target.checked)}
            />{' '}
            Add a local time note
          </label>
        </SheetBridge>
      )}
    </>
  );

  if (isPathShell) {
    return (
      <div
        className={`${shellPrefix}-shell${isGridFamily ? ' grid-family-shell' : ''}${isGridFamily || isParlance || isPokeguess ? ' compact-game-shell' : ''}${isPokeguess ? ' pokeguess-shell' : ''}${celebrating && gamePrefs.celebration ? ` ${shellPrefix}-shell--celebrating` : ''}`}
        style={shellCss}
        {...shellData}
      >
        <a className="shell-day-skip encore-focus-ring" href="#play-board">
          Skip to board
        </a>
        {isGridFamily || isParlance || isPokeguess ? (
          <header className={`${shellPrefix}-shell__header`}>
            <div className={`${shellPrefix}-shell__left`}>
              <BrandHomeLink back className={`${shellPrefix}-shell__back encore-focus-ring`} />
              <h1 className={`${shellPrefix}-shell__title`}>{shellName}</h1>
            </div>
            <div className={`${shellPrefix}-shell__right`}>
              <span className="shell-day-score-timer" aria-hidden="true">
                <Timer
                  running={running && !boardHelpOpen}
                  initialMs={elapsedMs}
                  onTick={(ms) => {
                    elapsedRef.current = ms;
                    setElapsedMs(ms);
                  }}
                />
              </span>
              <button
                type="button"
                className="shell-day-chip encore-focus-ring"
                aria-pressed={showTimer}
                onClick={() => {
                  setShowTimer((value) => {
                    const next = !value;
                    try {
                      localStorage.setItem(TIMER_KEY, next ? '1' : '0');
                    } catch {
                      /* private mode */
                    }
                    return next;
                  });
                }}
              >
                {showTimer ? formatMsShort(tabHidden ? shownMs : elapsedMs) : 'Timer'}
              </button>
              <StreakBadge count={stats?.currentStreak ?? 0} />
              <details className="grid-family-tools">
                <summary className="shell-day-chip encore-focus-ring">More</summary>
                <div className="grid-family-tools__menu">
                  <FeedbackButton
                    gameId={game}
                    puzzle={{
                      difficulty,
                      mode,
                      generatorVersion: gameModule.generatorVersion,
                      date,
                    }}
                  />
                  {!isGridFamily && (
                    <button
                      type="button"
                      className="shell-day-chip encore-focus-ring"
                      onClick={onReset}
                    >
                      Reset
                    </button>
                  )}
                </div>
              </details>
            </div>
            {modeNav}
          </header>
        ) : (
          <header className={`${shellPrefix}-shell__header`}>
            <div className={`${shellPrefix}-shell__left`}>
              <BrandHomeLink
                back
                className={`${shellPrefix}-shell__back encore-focus-ring encore-enter--soft`}
              />
              <h1 className={`${shellPrefix}-shell__title encore-enter--brand`}>{shellName}</h1>
              {modeNav}
            </div>
            <div className={`${shellPrefix}-shell__right encore-enter encore-enter-delay-2`}>
              <FeedbackButton
                gameId={game}
                puzzle={{ difficulty, mode, generatorVersion: gameModule.generatorVersion, date }}
              />
              <span className="shell-day-score-timer">
                <Timer
                  running={running}
                  initialMs={elapsedMs}
                  onTick={(ms) => {
                    elapsedRef.current = ms;
                    setElapsedMs(ms);
                  }}
                />
              </span>
              {showTimer ? (
                <span className="tabular-nums text-lg font-semibold" aria-label="Timer">
                  {formatMsShort(tabHidden ? shownMs : elapsedMs)}
                </span>
              ) : null}
              <button
                type="button"
                className="shell-day-chip encore-focus-ring"
                onClick={() => {
                  setShowTimer((value) => {
                    const next = !value;
                    try {
                      localStorage.setItem(TIMER_KEY, next ? '1' : '0');
                    } catch {
                      /* ignore */
                    }
                    return next;
                  });
                }}
              >
                {showTimer ? 'Hide timer' : 'Timer'}
              </button>
              <StreakBadge count={stats?.currentStreak ?? 0} />
              <FeedbackButton
                gameId={game}
                puzzle={{ difficulty, mode, generatorVersion: gameModule.generatorVersion, date }}
              />
              <Link
                to={`/${game}/settings`}
                className={`${shellPrefix}-shell__settings encore-focus-ring`}
                aria-label={`${shellName} settings`}
              >
                Settings
              </Link>
              <button
                type="button"
                className={`${shellPrefix}-shell__reset encore-focus-ring`}
                onClick={onReset}
              >
                Reset
              </button>
            </div>
          </header>
        )}
        <ShellChrome compact={isGridFamily || isPokeguess} />
        <main
          id={isGridFamily ? 'main' : undefined}
          tabIndex={-1}
          className={`${shellPrefix}-shell__main`}
        >
          <div
            id="play-board"
            tabIndex={-1}
            className={`${shellPrefix}-shell__panel${isGlyph ? ` ${shellPrefix}-shell__panel--glyph` : ''}${isTaxonomy ? ` ${shellPrefix}-shell__panel--kinship` : ''}${isAtlas ? ` ${shellPrefix}-shell__panel--atlas` : ''} encore-enter encore-enter-delay-3`}
          >
            {accountsEnabled && !authUser ? (
              <p className="shell-day-guest">Progress stays on this browser until you sign in.</p>
            ) : null}
            {isGlyph && themeNote ? <p className="glyph-theme-eyebrow">{themeNote}</p> : null}
            <div className={`${shellPrefix}-shell__meta`} role="status" aria-label="Puzzle details">
              <span className="play-meta-tag play-meta-tag--mode">{playModeLabel}</span>
              {cataloguePuzzleId != null ? (
                <span className="play-meta-tag play-meta-tag--id">#{cataloguePuzzleId}</span>
              ) : null}
              {mode === 'archive' && date ? (
                <time className="play-meta-tag" dateTime={date}>
                  {date}
                </time>
              ) : null}
              <span className={`play-meta-tag play-meta-tag--${playDiffLabel}`}>
                {playDiffLabel}
              </span>
              {glyphState ? (
                <span className="play-meta-tag play-meta-tag--guess">
                  {glyphState.guesses.length} / {glyphState.puzzle.maxGuesses}
                </span>
              ) : null}
              {glyphState?.hardMode ? (
                <span className="play-meta-tag play-meta-tag--hard-mode">Hard mode</span>
              ) : null}
              {mode === 'practice' && practiceToken ? (
                <span className="shell-day-practice-token">
                  <code title={practiceToken}>{practiceToken}</code>
                  <button
                    type="button"
                    className="shell-day-chip encore-focus-ring"
                    onClick={() => {
                      void navigator.clipboard.writeText(practiceToken).catch(() => undefined);
                    }}
                  >
                    Copy
                  </button>
                </span>
              ) : null}
              {(isTaxonomy || (isGridFamily && !curatedPlay)) && (
                <DifficultyPicker
                  value={difficulty}
                  options={[...gameModule.difficulties]}
                  onChange={onDifficultyChange}
                />
              )}
            </div>
            <Suspense fallback={<p role="status">Loading board…</p>}>
              <Board
                puzzle={puzzle}
                playState={playState}
                onMove={applyMove}
                onUndo={onUndo}
                onHelpVisibilityChange={setBoardHelpOpen}
                solved={solved}
                compact
                solution={solution}
                revealSolution={devTools && showSolution}
                shakeToken={shakeToken}
                assistive={gamePrefs.assistive}
                replayPath={isStitch && solved ? replayPath : null}
                haptics={gamePrefs.haptics}
                illegalShake={gamePrefs.illegalShake}
                pathWidth={gamePrefs.pathWidth}
                pathStyle={gamePrefs.pathStyle}
                sfx={sfxOptions}
                rejectReason={isGlyph || isPokeguess ? rejectReason : null}
                tileFlip={gamePrefs.pathPulse}
                gameId={game}
                mode={mode}
                date={date ?? null}
              />
            </Suspense>

            {isGridFamily && rejectReason ? (
              <p className="beta-grid-alert" role="status">
                {rejectReason}
              </p>
            ) : null}
            {isGridFamily && !curatedPlay ? (
              <p className="grid-family-difficulty-note">Each difficulty saves its own progress.</p>
            ) : null}
            {deadEndMsg ? (
              <p className={`${shellPrefix}-shell__coach`} role="status">
                {deadEndMsg}
              </p>
            ) : null}

            <div className={`${shellPrefix}-shell__actions`}>
              {isGridFamily && (
                <button
                  type="button"
                  className={`${shellPrefix}-action encore-focus-ring`}
                  onClick={onReset}
                  disabled={solved}
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                className={`${shellPrefix}-action encore-focus-ring`}
                onClick={() => {
                  unlockGameSfx();
                  onUndo();
                }}
                disabled={solved || !canUndoGame(game, playState)}
                hidden={isTaxonomy || isAtlas || isPokeguess}
              >
                Undo{undoDepth(game, playState) > 0 ? ` (${undoDepth(game, playState)})` : ''}
              </button>
              {isGlyph || isPokeguess || (isAtlas && !gameModule.hint(playState)) ? null : (
                <button
                  type="button"
                  className={`${shellPrefix}-action ${shellPrefix}-action--primary encore-focus-ring`}
                  onClick={requestHint}
                  disabled={
                    solved ||
                    (isTaxonomy &&
                      (Boolean(gameModule.isFailed?.(playState)) || !gameModule.hint(playState)))
                  }
                >
                  Hint
                </button>
              )}
            </div>

            <div className={`${shellPrefix}-shell__toggles`}>
              <label className={`${shellPrefix}-devtools`}>
                <input
                  type="checkbox"
                  checked={gamePrefs.assistive}
                  onChange={(e) => updateGamePrefs({ assistive: e.target.checked })}
                />
                Larger targets
              </label>
              {devTools && (
                <label className={`${shellPrefix}-devtools`}>
                  <input
                    type="checkbox"
                    checked={showSolution}
                    onChange={(e) => setShowSolution(e.target.checked)}
                    disabled={!solution}
                  />
                  Show solution
                </label>
              )}
            </div>

            <details
              className={`${shellPrefix}-howto`}
              open={howtoOpen}
              onToggle={(e) => setHowtoOpen((e.target as HTMLDetailsElement).open)}
            >
              <summary>How to play</summary>
              {isAtlas ? (
                <p>
                  Search for a country and press Guess. Each miss paints that country on the globe
                  with a hotter colour the closer you are. There is no guess limit - your score is
                  how many tries you needed.{' '}
                  {game === 'atlas'
                    ? 'Hints reveal the continent.'
                    : 'Guesses stay inside this continent.'}{' '}
                  Submitted guesses cannot be undone.
                </p>
              ) : isParlance ? (
                <p>
                  Search for a language by name, native name or ISO code. Each guess reveals the
                  closest documented family or subgroup. Find the exact language in 20 guesses.
                  Hints reveal a branch or isolate status and count in your result. World languages
                  is a navigation root, not a proven common ancestor. Isolates stand independently.
                  Submitted guesses cannot be undone.
                </p>
              ) : isStack ? (
                <p>
                  Search for a technology and submit a guess. Follow the deepest shared branch to
                  find the answer in 20 guesses. A branch includes the technology itself and its
                  descendants. Hints reveal the next group and count in your result. This is a
                  curated ecosystem map; tools may support other languages too.
                </p>
              ) : isKinship ? (
                <p>
                  Search for an animal and choose a species, then press Guess. Each guess reveals
                  the closest shared classification. Follow the highlighted branch to find the
                  animal in 20 guesses. Hints reveal the next group and are recorded in your result.
                  Submitted guesses cannot be undone.
                </p>
              ) : isGrove ? (
                <p>
                  Search for a plant and choose a species, then press Guess. Each guess reveals the
                  closest shared classification. Follow the highlighted branch to find the plant in
                  20 guesses. Hints reveal the next group and are recorded in your result. Submitted
                  guesses cannot be undone.
                </p>
              ) : isPokeguess ? (
                <p>
                  Search the National Dex (#1-1025) by name or number and submit a guess. Each miss
                  shows whether generation, types, color, and evolution stage match the daily
                  Pokémon. Green matches; red does not. Regional forms count as their base species.
                  Submitted guesses cannot be undone.
                </p>
              ) : isGlyph ? (
                <p>
                  Type a five-letter word and press Enter. Teal is the right letter in the right
                  place. Amber is in the word, wrong place. Grey is out. Duo and Trio apply one
                  guess to every unsolved board. Keyboard: letters, Backspace, Enter.
                </p>
              ) : isWeave ? (
                <p>
                  Trace orthogonal paths that spell each word in the bank. Every letter cell is used
                  exactly once. Walls block edges. Complete words in any order. Type adjacent
                  letters, use Backspace to remove a letter, or Escape to clear your active path.
                  Use the Hint button for help.
                </p>
              ) : isQuilt ? (
                <p>
                  Drag from a coloured seed to grow its rectangle - it stays when you release, and
                  you can drag again to resize. Chip shape shows square / tall / wide / any; a
                  number is the required size (dashed border = not matching yet). Long-press a seed
                  to clear. Keyboard: focus a clue, Enter to resize, arrows to size, Enter to place,
                  Escape to cancel. U undoes; H requests a hint.
                </p>
              ) : isLattice ? (
                <p>
                  Fill the 6x6 grid so every row, column, and 2x3 box contains digits 1-6 once. Tap
                  a cell, then a digit. Toggle Notes for pencil marks. Keyboard: <kbd>U</kbd> undo,{' '}
                  <kbd>H</kbd> hint.
                </p>
              ) : isPolar ? (
                <p>
                  Paint every cell ink or open. Each row and column stays balanced, and three
                  identical tiles never sit in a line. Given tiles stay put. Keyboard: <kbd>U</kbd>{' '}
                  undo, <kbd>H</kbd> hint.
                </p>
              ) : isCrest ? (
                <p>
                  Place marks so none share a row, column, or diagonal. Given marks are locked. Tap
                  an empty cell to place or lift a mark. Keyboard: <kbd>U</kbd> undo, <kbd>H</kbd>{' '}
                  hint.
                </p>
              ) : isRung ? (
                <p>
                  Change one letter at a time. Every rung must be a word. The bottom and top words
                  stay fixed. Keyboard: <kbd>U</kbd> undo, <kbd>H</kbd> hint.
                </p>
              ) : isNeedle ? (
                <p>
                  Read the clue words and choose the one category they share. A wrong choice can be
                  tried again. Keyboard: <kbd>U</kbd> undo, <kbd>H</kbd> hint.
                </p>
              ) : isMeld ? (
                <p>
                  Drag a number onto an equal neighbour. The sum stays on the destination. Wildcards
                  marked +2, +4, or x2 merge with any number, never with each other. Clear the board
                  down to one tile. Keyboard: arrows and Enter, <kbd>U</kbd> undo, <kbd>H</kbd>{' '}
                  hint.
                </p>
              ) : (
                <p>
                  Drag a continuous line from <strong>1</strong> through every cell. Hit numbered
                  waypoints in order. You cannot cross walls or revisit cells. Fill the whole grid
                  to win. Keyboard: arrows + Enter, <kbd>U</kbd> undo, <kbd>H</kbd> hint.
                </p>
              )}
            </details>
          </div>
        </main>

        {victory}
        {hostExtras}
        <ShareSheet
          open={shareOpen}
          url={shareUrl}
          {...(shareText ? { text: shareText } : {})}
          onClose={() => {
            setShareOpen(false);
            track('share.copy', { gameId: game, mode });
          }}
        />
      </div>
    );
  }

  const chrome = (
    <>
      <HintButton onClick={requestHint} disabled={!playState || solved} />
      <UndoResetButtons
        onUndo={onUndo}
        onReset={onReset}
        canUndo={playState ? canUndoGame(game, playState) : false}
      />
      <button
        type="button"
        className="encore-focus-ring rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-4 py-2 min-h-[44px]"
        onClick={() => setShareOpen(true)}
        aria-label="Share"
      >
        Share
      </button>
    </>
  );

  return (
    <>
      <a className="shell-day-skip encore-focus-ring" href="#play-board">
        Skip to board
      </a>
      <AppShell
        header={
          <>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="play-nav">
                <BrandHomeLink className="play-nav__home encore-focus-ring encore-enter--soft" />
                <h1 className="play-nav__title encore-enter--brand">{gameModule.displayName}</h1>
                {modeNav}
              </div>
              <div className="flex items-center gap-3 encore-enter encore-enter-delay-2">
                <span className="shell-day-score-timer">
                  <Timer
                    running={running}
                    initialMs={elapsedMs}
                    onTick={(ms) => {
                      elapsedRef.current = ms;
                      setElapsedMs(ms);
                    }}
                  />
                </span>
                <StreakBadge count={stats?.currentStreak ?? 0} />
                <FeedbackButton
                  gameId={game}
                  puzzle={{ difficulty, mode, generatorVersion: gameModule.generatorVersion, date }}
                />
              </div>
            </div>
            <ShellChrome />
            {accountsEnabled && !authUser ? (
              <p className="shell-day-guest">Progress stays on this browser until you sign in.</p>
            ) : null}
          </>
        }
        board={
          <div id="play-board" className="encore-enter encore-enter-delay-3">
            <Suspense fallback={<p role="status">Loading board…</p>}>
              <Board
                puzzle={puzzle}
                playState={playState}
                onMove={applyMove}
                onUndo={onUndo}
                solved={solved}
              />
            </Suspense>
          </div>
        }
        sidebar={
          <SidePanel>
            <div className="encore-enter encore-enter-delay-4 space-y-4">
              <DifficultyPicker
                value={difficulty}
                options={[...gameModule.difficulties]}
                onChange={onDifficultyChange}
              />
              <StatPanel
                plays={stats?.plays ?? 0}
                wins={stats?.wins ?? 0}
                bestTimeMs={stats?.bestTimeMs ?? null}
              />
              <div className="hidden lg:flex gap-2 flex-wrap">{chrome}</div>
            </div>
          </SidePanel>
        }
        bottomBar={
          <BottomBar>
            <div className="encore-enter encore-enter-delay-4">{chrome}</div>
          </BottomBar>
        }
      />
      {victory}
      {hostExtras}
      <ShareSheet open={shareOpen} url={shareUrl} onClose={() => setShareOpen(false)} />
    </>
  );
}
