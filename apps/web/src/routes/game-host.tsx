import type { StatsResponse } from '@encore/shared';
import { dailySeed, type AnyGameModule, type StubPlayState } from '@encore/engine-core';
import { legalExtends, type StitchPlayState, type StitchPuzzle } from '@encore/game-stitch';
import {
  legalExtends as wendLegalExtends,
  type WeavePlayState,
  type WeavePuzzle,
} from '@encore/game-weave';
import type { QuiltPlayState, QuiltPuzzle } from '@encore/game-quilt';
import type { LatticePlayState, LatticePuzzle } from '@encore/game-lattice';
import type { PolarPlayState, PolarPuzzle } from '@encore/game-polar';
import type { CrestPlayState, CrestPuzzle } from '@encore/game-crest';
import type { RungPlayState, RungPuzzle } from '@encore/game-rung';
import type { NeedlePlayState, NeedlePuzzle } from '@encore/game-needle';
import {
  getAnimal,
  kinshipShareText,
  validateSavedPlay,
  type KinshipPlayState,
} from '@encore/game-kinship';
import {
  glyphScoreLabel,
  glyphShareGrid,
  isGlyphGameId,
  presetForGameId,
  type GlyphPlayState,
  type GlyphPuzzle,
} from '@encore/game-glyph';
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
} from '../games/registry.js';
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
import { apiUrl, ensureSession } from '../lib/session.js';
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
import GenerateWorker from '../workers/generate.worker?worker';

export type GameMode = 'daily' | 'practice' | 'archive';

interface PersistedState {
  puzzle: unknown;
  playState: unknown;
  difficulty: string;
  elapsedMs: number;
  date?: string;
  seed?: string;
}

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

function defaultDifficulty(gameId: string, fromQuery: string | null): string {
  if (gameId === 'kinship' && fromQuery && !['easy', 'medium', 'hard'].includes(fromQuery))
    return 'easy';
  if (fromQuery) return fromQuery;
  return gameId === 'stitch' ||
    gameId === 'weave' ||
    gameId === 'quilt' ||
    gameId === 'lattice' ||
    isBetaGrid(gameId) ||
    isGlyphGameId(gameId) ||
    gameId === 'kinship'
    ? 'easy'
    : 'medium';
}

function isBetaGrid(gameId: string): boolean {
  return gameId === 'polar' || gameId === 'crest' || gameId === 'rung' || gameId === 'needle';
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
    gameId === 'needle'
  ) {
    return ((playState as { history?: unknown[] }).history?.length ?? 0) > 0;
  }
  if (isGlyphGameId(gameId)) {
    return ((playState as GlyphPlayState).draft?.length ?? 0) > 0;
  }
  return false;
}

function isValidZipSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as StitchPuzzle | null;
  const s = saved.playState as StitchPlayState | null;
  if (!p || !s) return false;
  if (typeof p.rows !== 'number' || typeof p.cols !== 'number') return false;
  if (!Array.isArray(p.waypoints) || p.waypoints.length < 1) return false;
  if (!Array.isArray(s.path) || s.path.length < 1) return false;
  if (p.rows * p.cols < 9) return false;
  // Regenerate pre-end-on-K boards (generatorVersion < 2).
  if (typeof p.version === 'number' && p.version < 2) return false;
  return true;
}

function isValidWendSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as WeavePuzzle | null;
  const s = saved.playState as WeavePlayState | null;
  if (!p || !s) return false;
  if (typeof p.rows !== 'number' || typeof p.cols !== 'number') return false;
  if (typeof p.letters !== 'string' || p.letters.length !== p.rows * p.cols) return false;
  if (!Array.isArray(p.words) || p.words.length < 1) return false;
  if (!Array.isArray(s.activePath) || !Array.isArray(s.completed)) return false;
  return true;
}

function isValidPatchesSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as QuiltPuzzle | null;
  const s = saved.playState as QuiltPlayState | null;
  if (!p || !s) return false;
  if (typeof p.rows !== 'number' || typeof p.cols !== 'number') return false;
  if (!Array.isArray(p.clues) || p.clues.length < 1) return false;
  if (!Array.isArray(s.regions) || s.regions.length !== p.clues.length) return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function glyphGameName(gameId: string): string {
  return presetForGameId(gameId)?.displayName ?? 'Glyph';
}

function isValidGlyphSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as GlyphPuzzle | null;
  const s = saved.playState as GlyphPlayState | null;
  if (!p || !s) return false;
  if (typeof p.wordLength !== 'number' || typeof p.boardCount !== 'number') return false;
  if (!Array.isArray(p.answers) || p.answers.length !== p.boardCount) return false;
  if (!Array.isArray(s.guesses) || !Array.isArray(s.boards)) return false;
  if (s.boards.length !== p.boardCount) return false;
  return s.status === 'playing' || s.status === 'won' || s.status === 'lost';
}

function withGlyphHardMode(mod: AnyGameModule, state: unknown, enabled: boolean): unknown {
  if (!enabled) return state;
  const glyph = state as GlyphPlayState;
  if ((glyph.guesses?.length ?? 0) > 0 || glyph.hardMode) return state;
  const configured = mod.applyMove(state, { type: 'configure', hardMode: true });
  return configured.valid ? configured.state : state;
}

async function fetchGlyphDailyEncoded(
  gameId: string,
  mode: GameMode,
  date: string,
  difficulty: string,
): Promise<string | null> {
  try {
    const qs = new URLSearchParams({ mode, date, difficulty });
    const res = await fetch(`${apiUrl}/v1/puzzles/${encodeURIComponent(gameId)}?${qs}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { encodedPuzzle?: string };
    return typeof body.encodedPuzzle === 'string' ? body.encodedPuzzle : null;
  } catch {
    return null;
  }
}

function isValidPolarSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as PolarPuzzle | null;
  const s = saved.playState as PolarPlayState | null;
  if (!p || !s) return false;
  if (p.size !== 6 && p.size !== 8) return false;
  const n = p.size * p.size;
  if (!Array.isArray(p.givens) || p.givens.length !== n) return false;
  if (!Array.isArray(s.board) || s.board.length !== n) return false;
  if (!Array.isArray(s.solution) || s.solution.length !== n) return false;
  if (!Array.isArray(s.history)) return false;
  if (typeof p.version === 'number' && p.version < 1) return false;
  return true;
}

function isValidCrestSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as CrestPuzzle | null;
  const s = saved.playState as CrestPlayState | null;
  if (!p || !s) return false;
  if (p.size !== 5 && p.size !== 6 && p.size !== 8) return false;
  const n = p.size * p.size;
  if (!Array.isArray(p.givens) || p.givens.length !== n) return false;
  if (!Array.isArray(s.board) || s.board.length !== n) return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function isValidRungSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as RungPuzzle | null;
  const s = saved.playState as RungPlayState | null;
  if (!p || !s) return false;
  if (p.length < 3 || p.length > 5) return false;
  if (typeof p.start !== 'string' || typeof p.end !== 'string') return false;
  if (!Array.isArray(s.words) || s.words.length !== p.length) return false;
  if (!Array.isArray(s.solution) || s.solution.length !== p.length) return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function isValidNeedleSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as NeedlePuzzle | null;
  const s = saved.playState as NeedlePlayState | null;
  if (!p || !s) return false;
  if (!Array.isArray(p.members) || p.members.length < 3) return false;
  if (!Array.isArray(p.choices) || p.choices.length < 2) return false;
  if (!Array.isArray(s.eliminated)) return false;
  if (typeof s.solutionIndex !== 'number') return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

function isValidLatticeSaved(saved: PersistedState): boolean {
  const p = saved.puzzle as LatticePuzzle | null;
  const s = saved.playState as LatticePlayState | null;
  if (!p || !s) return false;
  if (p.size !== 6) return false;
  if (!Array.isArray(p.givens) || p.givens.length !== 36) return false;
  if (!Array.isArray(s.board) || s.board.length !== 36) return false;
  if (!Array.isArray(s.notes) || s.notes.length !== 36) return false;
  if (!Array.isArray(s.solution) || s.solution.length !== 36) return false;
  if (!Array.isArray(s.history)) return false;
  return true;
}

export function GameHost({ mode }: { mode: GameMode }) {
  const { game = 'stub', date: routeDate } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [difficulty, setDifficulty] = useState(() =>
    defaultDifficulty(game, searchParams.get('difficulty')),
  );
  const practiceSeedParam = searchParams.get('seed');
  const [puzzle, setPuzzle] = useState<unknown>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [shakeToken, setShakeToken] = useState(0);
  const [rejectReason, setRejectReason] = useState<string | null>(null);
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

  gameModuleRef.current = gameModule;
  const hardModeRef = useRef(gamePrefs.hardMode);
  hardModeRef.current = gamePrefs.hardMode;

  const date = mode === 'daily' ? todayIso() : routeDate;
  const isStitch = game === 'stitch';
  const isWeave = game === 'weave';
  const isQuilt = game === 'quilt';
  const isLattice = game === 'lattice';
  const isPolar = game === 'polar';
  const isCrest = game === 'crest';
  const isRung = game === 'rung';
  const isNeedle = game === 'needle';
  const isKinship = game === 'kinship';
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
    isGlyph ||
    isKinship;
  const practiceToken = mode === 'practice' ? searchParams.get('token') : null;
  const practiceTokenRef = useRef<string | null>(practiceToken);
  practiceTokenRef.current = practiceToken;

  const storageKey = useMemo(() => {
    if (game === 'kinship' && mode === 'archive' && date)
      return playStateKey(game, `archive:${date}:${difficulty}`);
    if (game === 'kinship' && mode === 'practice' && !practiceToken)
      return playStateKey(game, `practice:${difficulty}`);
    if (mode === 'archive' && date) return playStateKey(game, `archive:${date}`);
    if (mode === 'practice' && practiceToken) {
      return playStateKey(game, `practice:${practiceToken}`);
    }
    if (mode === 'daily' && date) return dailyPlayStateKey(game, date, difficulty);
    return playStateKey(game, mode);
  }, [game, mode, date, practiceToken, difficulty]);

  useEffect(() => {
    setDifficulty(defaultDifficulty(game, searchParams.get('difficulty')));
  }, [game, searchParams]);

  // Clear in-memory play as soon as the storage identity changes so the save
  // effect cannot write the previous puzzle/timer under the new key (catalogue Next).
  useEffect(() => {
    activeStorageKeyRef.current = null;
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
      .then((mod) => {
        if (!cancelled) setGameModule(mod);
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
    if (!betaReady || catalogLocked) return;
    if (!BoardComponent || !gameModule || !isKnownGame(game)) return;

    const mod = gameModule;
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

      const saved = await loadPlayState<PersistedState>(storageKey);
      if (saved && !cancelled) {
        const ok =
          game === 'stitch'
            ? isValidZipSaved(saved)
            : game === 'weave'
              ? isValidWendSaved(saved)
              : game === 'quilt'
                ? isValidPatchesSaved(saved)
                : game === 'lattice'
                  ? isValidLatticeSaved(saved)
                  : game === 'polar'
                    ? isValidPolarSaved(saved)
                    : game === 'crest'
                      ? isValidCrestSaved(saved)
                      : game === 'rung'
                        ? isValidRungSaved(saved)
                        : game === 'needle'
                          ? isValidNeedleSaved(saved)
                          : isGlyph
                            ? isValidGlyphSaved(saved)
                            : game === 'kinship'
                              ? validateSavedPlay(saved.puzzle, saved.playState)
                              : Boolean(saved.puzzle && saved.playState);
        if (
          ok &&
          isCurrentDatedSave(saved, date, saved.difficulty || difficulty, {
            requireDate: mode === 'daily',
          })
        ) {
          const restored = isGlyph
            ? withGlyphHardMode(mod, saved.playState, hardModeRef.current)
            : saved.playState;
          setPuzzle(saved.puzzle);
          setPlayState(restored);
          playStateRef.current = restored;
          if (game === 'kinship') {
            const kinship = restored as KinshipPlayState;
            moveCountRef.current = kinship.guesses.length;
            hintsUsedRef.current = kinship.hints.length;
            setHintsUsed(kinship.hints.length);
          }
          setDifficulty(saved.difficulty);
          setElapsedMs(saved.elapsedMs);
          elapsedRef.current = saved.elapsedMs;
          const alreadySolved = mod.isSolved(saved.playState);
          const alreadyFailed = Boolean(mod.isFailed?.(saved.playState));
          setRunning(!alreadySolved && !alreadyFailed);
          setVictoryOpen(alreadySolved || alreadyFailed);
          setSolution(mod.solve(saved.puzzle, 1)[0] ?? null);
          activeStorageKeyRef.current = storageKey;
          setLoading(false);
          if (!alreadySolved && sessionReadyRef.current) {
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
        await clearPlayStateSynced(storageKey);
      }

      try {
        const token = practiceToken ?? practiceSeedParam ?? crypto.randomUUID();
        let generatedPuzzle: unknown | null = null;
        let generatedSolution: unknown | null = null;
        if (isGlyph && (mode === 'daily' || mode === 'archive') && date) {
          const encoded = await fetchGlyphDailyEncoded(game, mode, date, difficulty);
          if (encoded) {
            generatedPuzzle = mod.decode(encoded);
            generatedSolution = mod.solve(generatedPuzzle, 1)[0] ?? null;
          }
        }
        const result = generatedPuzzle
          ? { puzzle: generatedPuzzle, solution: generatedSolution }
          : await client.generate({
              seed: token,
              difficulty,
              mode,
              gameId: game,
              ...(date ? { date } : {}),
            });
        if (cancelled) return;
        const p = result.puzzle;
        let state = mod.init(p);
        if (isGlyph) {
          state = withGlyphHardMode(mod, state, hardModeRef.current) as typeof state;
        }
        setPuzzle(p);
        setPlayState(state);
        playStateRef.current = state;
        setSolution(result.solution ?? mod.solve(p, 1)[0] ?? null);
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
        if (sessionReadyRef.current) {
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
    isGlyph,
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
      if (!current || !mod) return false;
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
        if (
          isGlyphGameId(game) &&
          (result.reason === 'short' || result.reason === 'unknown' || result.reason === 'hard')
        ) {
          setRejectReason(result.reason);
        }
        return false;
      }
      playStateRef.current = result.state;
      setPlayState(result.state);
      if (game === 'kinship') {
        const kinship = result.state as KinshipPlayState;
        moveCountRef.current = kinship.guesses.length;
        hintsUsedRef.current = kinship.hints.length;
        setHintsUsed(kinship.hints.length);
      }
      if (isGlyphGameId(game)) {
        setRejectReason(null);
        if (m.type === 'type') {
          playGameSfx('move', {
            enabled: gamePrefs.soundsEnabled,
            volume: gamePrefs.volume,
            tone: gamePrefs.tone,
          });
        } else if (m.type === 'submit' && !result.solved) {
          playGameSfx('word', {
            enabled: gamePrefs.soundsEnabled,
            volume: gamePrefs.volume,
            tone: gamePrefs.tone,
          });
        }
      }
      if (m.type === 'extend' || m.type === 'setRect' || m.type === 'submit') {
        moveCountRef.current += 1;
      }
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
        if (gamePrefs.celebration) setCelebrating(true);
        setVictoryOpen(true);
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
        if (
          token &&
          (game === 'stitch' ||
            game === 'weave' ||
            game === 'quilt' ||
            game === 'lattice' ||
            isBetaGrid(game) ||
            isGlyphGameId(game) ||
            game === 'kinship')
        ) {
          void markCatalogueCompleted(
            game,
            catalogueVersionForGame(game),
            token,
            elapsedRef.current,
          ).catch(() => undefined);
        }
        if (playIdRef.current) {
          const pid = playIdRef.current;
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
            elapsedMs: elapsedRef.current,
            moves: moveCountRef.current,
            hintsUsed: hintsUsedRef.current,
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
        }
      } else if (result.failed) {
        setRunning(false);
        setVictoryOpen(true);
        setDeadEndMsg(null);
        if (playIdRef.current) {
          const pid = playIdRef.current;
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
            elapsedMs: elapsedRef.current,
            moves: moveCountRef.current,
            hintsUsed: hintsUsedRef.current,
          })
            .then(async () => {
              const next = await fetchStats(game);
              setStats(next);
            })
            .catch(() => undefined);
        }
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
    [game, mode, gamePrefs, accountsEnabled, difficulty, date],
  );

  const onUndo = useCallback(() => {
    const mod = gameModuleRef.current;
    const current = playStateRef.current;
    if (!current || !mod) return;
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
  }, [game, gamePrefs.soundsEnabled, gamePrefs.tone, gamePrefs.volume]);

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
    if (isGlyphGameId(game)) {
      next = withGlyphHardMode(gameModule, next, gamePrefs.hardMode);
    }
    playStateRef.current = next;
    setPlayState(next);
    setRunning(true);
    setElapsedMs(0);
    elapsedRef.current = 0;
    setVictoryOpen(false);
    setCelebrating(false);
    setRejectReason(null);
    if (game === 'kinship') {
      moveCountRef.current = 0;
      hintsUsedRef.current = 0;
      setHintsUsed(0);
    }
  }, [puzzle, gameModule, game, gamePrefs.hardMode]);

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
    if (
      (game !== 'stitch' &&
        game !== 'weave' &&
        game !== 'quilt' &&
        game !== 'lattice' &&
        !isBetaGrid(game) &&
        !isGlyphGameId(game) &&
        game !== 'kinship') ||
      nextBusy
    )
      return;
    setNextBusy(true);
    try {
      const token = practiceTokenRef.current;
      const diff = (
        difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard'
          ? difficulty
          : 'medium'
      ) as 'easy' | 'medium' | 'hard';
      if (game === 'kinship' && mode === 'practice' && token && !isCuratedCatalogueToken(token)) {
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
  }, [difficulty, game, goToPractice, mode, navigate, nextBusy]);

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

  const onDifficultyChange = useCallback(
    (next: string) => {
      if (next === difficulty) return;
      if (game === 'kinship' && mode === 'practice' && practiceToken) {
        navigate(`/kinship/practice?difficulty=${encodeURIComponent(next)}`);
        return;
      }
      if (game === 'kinship') {
        setSearchParams((previous) => {
          const updated = new URLSearchParams(previous);
          updated.set('difficulty', next);
          return updated;
        });
        return;
      }
      setDifficulty(next);
    },
    [difficulty, game, mode, practiceToken, navigate, setSearchParams],
  );

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const solved = playState && gameModule ? gameModule.isSolved(playState) : false;

  const shareText = useMemo(() => {
    if (isKinship && playState)
      return kinshipShareText(playState as KinshipPlayState, date ?? 'Practice');
    if (isGlyph && playState) {
      const glyph = playState as GlyphPlayState;
      if (glyph.status === 'playing') return undefined;
      const day = date ?? todayIso();
      const hard = glyph.hardMode ? '*' : '';
      return `Encore ${glyphGameName(game)} ${glyphScoreLabel(glyph)}${hard}\n${day}\n${glyphShareGrid(glyph)}`;
    }
    if (!isStitch || !solved) return undefined;
    const ms = elapsedRef.current || elapsedMs;
    const total = Math.floor(ms / 1000);
    const m = Math.floor(total / 60);
    const s = (total % 60).toString().padStart(2, '0');
    const streak = stats?.currentStreak ?? 0;
    const day = date ?? todayIso();
    const grid = difficulty === 'hard' ? '7×7' : difficulty === 'medium' ? '6×6' : '5×5';
    return `Encore Stitch · ${day}\n${grid} · ${m}:${s}${streak ? ` · streak ${streak}` : ''}${hintsUsed ? ` · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'}` : ''}`;
  }, [
    isGlyph,
    isKinship,
    playState,
    game,
    isStitch,
    solved,
    elapsedMs,
    stats?.currentStreak,
    date,
    difficulty,
    hintsUsed,
  ]);

  useEffect(() => {
    if (!isPathShell || isGlyph || isKinship || solved) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        onHint();
      } else if (e.key === 'u' || e.key === 'U') {
        e.preventDefault();
        onUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPathShell, isGlyph, isKinship, solved, onHint, onUndo]);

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
      <Link to={`/${game}/settings`} className="play-nav__mode encore-focus-ring">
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
    return <p className="p-8 encore-enter--soft">Unknown game: {game}</p>;
  }

  if (catalogLocked) {
    return <BetaLockedNotice />;
  }

  if (error) {
    return (
      <div className="p-8 space-y-3 encore-enter--soft">
        <p className="text-[var(--encore-danger)]">{error}</p>
        <Link to="/" className="text-[var(--encore-accent)] underline">
          Back to Encore
        </Link>
      </div>
    );
  }

  if (loading || !BoardComponent || !gameModule || !puzzle || !playState) {
    return (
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
                        : isGlyph
                          ? 'Generating Glyph…'
                          : 'Loading puzzle…'}
      </p>
    );
  }

  const Board = BoardComponent;

  const showNext =
    isStitch ||
    isWeave ||
    isQuilt ||
    isLattice ||
    isPolar ||
    isCrest ||
    isRung ||
    isNeedle ||
    isGlyph ||
    isKinship;
  const shellName = isKinship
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
                  : isGlyph
                    ? glyphGameName(game)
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
  const kinshipState = isKinship && playState ? (playState as KinshipPlayState) : null;
  const victory = (
    <VictorySheet
      open={victoryOpen}
      elapsedMs={elapsedRef.current || elapsedMs}
      currentStreak={stats?.currentStreak ?? 0}
      maxStreak={stats?.maxStreak ?? 0}
      wins={stats?.wins ?? 0}
      bestTimeMs={stats?.bestTimeMs ?? null}
      {...(glyphState
        ? {
            outcome: glyphState.status === 'lost' ? ('lost' as const) : ('won' as const),
            guessesUsed: glyphState.guesses.length,
            maxGuesses: glyphState.puzzle.maxGuesses,
            answers: glyphState.puzzle.answers,
            ...(stats?.guessHistogram ? { guessHistogram: stats.guessHistogram } : {}),
          }
        : {})}
      {...(kinshipState
        ? {
            failureLabel: 'Round finished',
            outcome: kinshipState.status === 'lost' ? ('lost' as const) : ('won' as const),
            guessesUsed: kinshipState.guesses.length,
            maxGuesses: kinshipState.puzzle.maxGuesses,
            answers: [getAnimal(kinshipState.puzzle.targetId).name],
          }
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
      onPlayAgain={() => void onPlayAgain()}
      {...(showNext
        ? {
            onNext: () => void onNext(),
            nextLabel: nextBusy ? 'Loading…' : 'Next',
            nextDisabled: nextBusy,
          }
        : {})}
      onShare={() => {
        setVictoryOpen(false);
        setShareOpen(true);
      }}
    />
  );

  if (isPathShell) {
    return (
      <div
        className={`${shellPrefix}-shell${celebrating && gamePrefs.celebration ? ` ${shellPrefix}-shell--celebrating` : ''}`}
        style={shellCss}
        {...shellData}
      >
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
            <Timer
              running={running}
              initialMs={elapsedMs}
              onTick={(ms) => {
                elapsedRef.current = ms;
                setElapsedMs(ms);
              }}
            />
            <StreakBadge count={stats?.currentStreak ?? 0} />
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

        <main className={`${shellPrefix}-shell__main`}>
          <div
            className={`${shellPrefix}-shell__panel${isGlyph ? ` ${shellPrefix}-shell__panel--glyph` : ''}${isKinship ? ` ${shellPrefix}-shell__panel--kinship` : ''} encore-enter encore-enter-delay-3`}
          >
            <div className={`${shellPrefix}-shell__meta`} role="status" aria-label="Puzzle details">
              <span className="play-meta-tag play-meta-tag--mode">{playModeLabel}</span>
              {cataloguePuzzleId != null ? (
                <span className="play-meta-tag play-meta-tag--id">#{cataloguePuzzleId}</span>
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
              {isKinship && (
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
                rejectReason={isGlyph ? rejectReason : null}
                tileFlip={gamePrefs.pathPulse}
              />
            </Suspense>

            {deadEndMsg ? (
              <p className={`${shellPrefix}-shell__coach`} role="status">
                {deadEndMsg}
              </p>
            ) : null}

            <div className={`${shellPrefix}-shell__actions`}>
              <button
                type="button"
                className={`${shellPrefix}-action encore-focus-ring`}
                onClick={() => {
                  unlockGameSfx();
                  onUndo();
                }}
                disabled={!canUndoGame(game, playState)}
                hidden={isKinship}
              >
                Undo
              </button>
              {isGlyph ? null : (
                <button
                  type="button"
                  className={`${shellPrefix}-action ${shellPrefix}-action--primary encore-focus-ring`}
                  onClick={onHint}
                  disabled={
                    solved ||
                    (isKinship &&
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
              {isKinship ? (
                <p>
                  Search for an animal and choose a species, then press Guess. Each guess reveals
                  the closest shared classification. Follow the highlighted branch to find the
                  animal in 20 guesses. Hints reveal the next group and are recorded in your result.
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
                  exactly once. Walls block edges. Complete words in any order. Keyboard:{' '}
                  <kbd>U</kbd> undo, <kbd>H</kbd> hint.
                </p>
              ) : isQuilt ? (
                <p>
                  Drag from a coloured seed to grow its rectangle - it stays when you release, and
                  you can drag again to resize. Chip shape shows square / tall / wide / any; a
                  number is the required size (dashed border = not matching yet). Long-press a seed
                  to clear. Keyboard: <kbd>U</kbd> undo, <kbd>H</kbd> hint.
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
      <HintButton onClick={onHint} disabled={!playState || solved} />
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
      <AppShell
        header={
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="play-nav">
              <BrandHomeLink className="play-nav__home encore-focus-ring encore-enter--soft" />
              <h1 className="play-nav__title encore-enter--brand">{gameModule.displayName}</h1>
              {modeNav}
            </div>
            <div className="flex items-center gap-3 encore-enter encore-enter-delay-2">
              <Timer
                running={running}
                initialMs={elapsedMs}
                onTick={(ms) => {
                  elapsedRef.current = ms;
                  setElapsedMs(ms);
                }}
              />
              <StreakBadge count={stats?.currentStreak ?? 0} />
            </div>
          </div>
        }
        board={
          <div className="encore-enter encore-enter-delay-3">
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
      <ShareSheet open={shareOpen} url={shareUrl} onClose={() => setShareOpen(false)} />
    </>
  );
}
