import type { StatsResponse } from '@encore/shared';
import { stubGameModule, type StubPlayState, type StubPuzzle } from '@encore/engine-core';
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
import { useParams, useSearchParams } from 'react-router-dom';
import { loadGameBoard, loadGameModule, type StubBoardProps } from '../games/registry.js';
import {
  clearPlayState,
  loadPlayState,
  playStateKey,
  savePlayState,
} from '../lib/play-state-db.js';
import { completePlay, startPlay } from '../lib/plays.js';
import { fetchStats } from '../lib/stats.js';
import { ensureSession } from '../lib/session.js';
import GenerateWorker from '../workers/generate.worker?worker';

export type GameMode = 'daily' | 'practice' | 'archive';

interface PersistedState {
  puzzle: StubPuzzle;
  playState: StubPlayState;
  difficulty: string;
  elapsedMs: number;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function GameHost({ mode }: { mode: GameMode }) {
  const { game = 'stub', date: routeDate } = useParams();
  const [searchParams] = useSearchParams();
  const [difficulty, setDifficulty] = useState(searchParams.get('difficulty') ?? 'medium');
  const [puzzle, setPuzzle] = useState<StubPuzzle | null>(null);
  const [playState, setPlayState] = useState<StubPlayState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [running, setRunning] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [BoardComponent, setBoardComponent] = useState<ComponentType<StubBoardProps> | null>(null);
  const [generationEpoch, setGenerationEpoch] = useState(0);
  const workerRef = useRef<WebWorkerClient | null>(null);
  const playIdRef = useRef<string | null>(null);
  const elapsedRef = useRef(0);

  const date = mode === 'daily' ? todayIso() : routeDate;

  const storageKey = useMemo(
    () => playStateKey(game, mode === 'archive' ? `archive:${date}` : mode),
    [game, mode, date],
  );

  useEffect(() => {
    ensureSession()
      .then(() => setSessionReady(true))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Session failed'));
  }, []);

  useEffect(() => {
    if (!sessionReady || !game) return;
    let cancelled = false;
    fetchStats(game)
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => {
        // Stats are optional until persistence lands in Phase 4
      });
    return () => {
      cancelled = true;
    };
  }, [sessionReady, game]);

  useEffect(() => {
    let cancelled = false;
    loadGameModule(game)
      .then(() => loadGameBoard(game))
      .then((Board) => {
        if (!cancelled) setBoardComponent(() => Board);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unknown game');
      });
    return () => {
      cancelled = true;
    };
  }, [game]);

  useEffect(() => {
    if (!sessionReady || !BoardComponent || game !== 'stub') return;

    let cancelled = false;
    const client = new WebWorkerClient(new GenerateWorker());
    workerRef.current = client;

    async function init() {
      setLoading(true);
      setError(null);
      const saved = await loadPlayState<PersistedState>(storageKey);
      if (saved && !cancelled) {
        setPuzzle(saved.puzzle);
        setPlayState(saved.playState);
        setDifficulty(saved.difficulty);
        setElapsedMs(saved.elapsedMs);
        setRunning(!saved.playState.solved);
        setLoading(false);
        return;
      }

      try {
        const token = crypto.randomUUID();
        const result = await client.generate({
          seed: token,
          difficulty,
          mode,
          gameId: game,
          ...(date ? { date } : {}),
        });
        if (cancelled) return;
        const p = result.puzzle as StubPuzzle;
        const state = stubGameModule.init(p);
        setPuzzle(p);
        setPlayState(state);
        setRunning(true);
        try {
          const play = await startPlay({
            gameId: game,
            mode,
            difficulty: difficulty as 'easy' | 'medium' | 'hard',
            ...(date ? { date } : {}),
            seed: token,
          });
          playIdRef.current = play.id;
        } catch {
          // Play recording requires DATABASE_URL — local puzzle still works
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
  }, [sessionReady, BoardComponent, game, mode, date, difficulty, storageKey, generationEpoch]);

  useEffect(() => {
    if (!puzzle || !playState) return;
    const payload: PersistedState = { puzzle, playState, difficulty, elapsedMs };
    void savePlayState(storageKey, payload);
  }, [puzzle, playState, difficulty, elapsedMs, storageKey]);

  const applyMove = useCallback(
    (move: { guess: number }) => {
      if (!playState) return;
      const result = stubGameModule.applyMove(playState, move);
      setPlayState(result.state);
      if (result.solved) {
        setRunning(false);
        vibrate(50);
        if (playIdRef.current) {
          void completePlay({
            playId: playIdRef.current,
            status: 'completed',
            elapsedMs: elapsedRef.current,
          })
            .then(() => fetchStats(game))
            .then(setStats)
            .catch(() => undefined);
        }
      } else if (!result.valid) {
        vibrate([20, 40, 20]);
      }
    },
    [playState, game],
  );

  const onUndo = useCallback(() => {
    if (!playState || playState.guesses.length === 0) return;
    const guesses = playState.guesses.slice(0, -1);
    setPlayState({ ...playState, guesses, solved: false });
    setRunning(true);
  }, [playState]);

  const onReset = useCallback(() => {
    if (!puzzle) return;
    setPlayState(stubGameModule.init(puzzle));
    setRunning(true);
    setElapsedMs(0);
  }, [puzzle]);

  const onHint = useCallback(() => {
    if (!playState) return;
    const hint = stubGameModule.hint(playState);
    if (hint) applyMove(hint.move);
  }, [applyMove, playState]);

  const onDifficultyChange = useCallback(
    async (next: string) => {
      if (next === difficulty) return;
      setDifficulty(next);
      await clearPlayState(storageKey);
      setPuzzle(null);
      setPlayState(null);
      setGenerationEpoch((e) => e + 1);
    },
    [difficulty, storageKey],
  );

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const chrome = (
    <>
      <HintButton onClick={onHint} disabled={!playState || playState.solved} />
      <UndoResetButtons
        onUndo={onUndo}
        onReset={onReset}
        canUndo={(playState?.guesses.length ?? 0) > 0}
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

  if (game !== 'stub') {
    return <p className="p-8">Unknown game: {game}</p>;
  }

  if (loading || !BoardComponent) {
    return (
      <p className="p-8" role="status">
        Loading puzzle…
      </p>
    );
  }
  if (error) return <p className="p-8 text-[var(--encore-danger)]">{error}</p>;
  if (!puzzle || !playState) return null;

  const Board = BoardComponent;

  return (
    <>
      <AppShell
        header={
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h1 className="text-xl font-bold capitalize">{game}</h1>
            <div className="flex items-center gap-3">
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
          <Suspense fallback={<p role="status">Loading board…</p>}>
            <Board
              puzzle={puzzle}
              playState={playState}
              onMove={applyMove}
              onUndo={onUndo}
              solved={playState.solved}
            />
          </Suspense>
        }
        sidebar={
          <SidePanel>
            <DifficultyPicker
              value={difficulty}
              options={stubGameModule.difficulties}
              onChange={onDifficultyChange}
            />
            <StatPanel
              plays={stats?.plays ?? 0}
              wins={stats?.wins ?? 0}
              bestTimeMs={stats?.bestTimeMs ?? null}
            />
            <div className="hidden lg:flex gap-2 flex-wrap">{chrome}</div>
          </SidePanel>
        }
        bottomBar={<BottomBar>{chrome}</BottomBar>}
      />
      <ShareSheet open={shareOpen} url={shareUrl} onClose={() => setShareOpen(false)} />
    </>
  );
}
