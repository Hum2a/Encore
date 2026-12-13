import {
  battleScore,
  createSummitModule,
  puzzleContext,
  resultFromState,
  SANDBOX_CHALLENGE_ID,
  SANDBOX_MODIFIERS,
  sandboxCatalog,
  sandboxContent,
  sandboxProblem,
  sandboxPuzzle,
  CUSTOM_SET_RULESET,
  type CompiledSet,
  type SandboxConfig,
  type SummitMove,
  type SummitPlayState,
} from '@encore/game-summit';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSummitBattleMusic } from '../../components/battle-music.js';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { BattlePanel } from './battle-panel.js';
import { BattleReportSheet } from './battle-report.js';
import { sandboxVsTodayConfig } from './delight-helpers.js';
import { PreBattle } from './pre-battle.js';
import { ReplayViewer } from './replay-viewer.js';
import { SummitSkinProvider } from './slots/index.js';
import { useSkin } from './slots/registry.js';
import { useBattle } from './use-battle.js';
import { sandboxAccess, type SandboxAccess } from './summit-helpers.js';
import { resultVoiceLine, sandboxTeamTotals } from './qol-wave.js';
import {
  deleteSandboxTeam,
  duplicateSandboxTeam,
  listSandboxTeams,
  saveSandboxTeam,
  type SavedSandboxTeam,
} from './sandbox-teams.js';
import { useBattleFeedback } from './use-battle-feedback.js';
import { useOutcomeSting } from './use-outcome-sting.js';
import { rulesetLegalityHint } from './rule-cards.js';

type Pip = 'standing' | 'down' | 'unknown';

// The custom set builder and its Gen 3 legality data are their own lazy chunk.
const SetBuilder = lazy(() => import('./set-builder.js'));
const SandboxPaste = lazy(() => import('./sandbox-paste.js'));

const ref = (a: { id: string; version: number }) => `${a.id}@${a.version}`;

function SandboxBattle({ config, onExit }: { config: SandboxConfig; onExit: () => void }) {
  const { slots } = useSkin();
  const { prefs } = useSummitPrefs();
  const navigate = useNavigate();
  const content = useMemo(() => sandboxContent(config), [config]);
  const puzzle = useMemo(() => sandboxPuzzle(config), [config]);
  const mod = useMemo(() => createSummitModule(SANDBOX_CHALLENGE_ID, content), [content]);
  const context = useMemo(() => puzzleContext(content, puzzle), [content, puzzle]);
  // Marked as practice so undo works; nothing here is ever saved or sent.
  const [playState, setPlayState] = useState<SummitPlayState>(
    () => mod.applyMove(mod.init(puzzle), { type: 'practice' }).state,
  );
  const stateRef = useRef(playState);
  const onMove = useCallback(
    (move: SummitMove) => {
      const next = mod.applyMove(stateRef.current, move);
      if (!next.valid) return false;
      stateRef.current = next.state;
      setPlayState(next.state);
      return true;
    },
    [mod],
  );
  const battle = useBattle({
    puzzle,
    playState,
    onMove,
    trainerName: context.trainer.name,
    queue: { textSpeed: prefs.textSpeed, autoAdvance: prefs.autoAdvance },
    forecast: prefs.damageRanges,
    content,
  });
  useBattleFeedback(
    battle.queue.state.current,
    battle.queue.state.pending,
    battle.queue.playing,
    prefs,
  );
  useSummitBattleMusic(playState.phase, prefs);
  const [resultOpen, setResultOpen] = useState(false);
  const [replayOpen, setReplayOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const onFinished = useCallback(() => setResultOpen(true), []);
  useOutcomeSting({
    phase: playState.phase,
    outcome: playState.outcome,
    resultOpen,
    prefs,
    voiceLine: playState.outcome
      ? resultVoiceLine(playState.outcome, context.trainer.name, playState.forfeited)
      : '',
    dedupeKey: `sandbox:${playState.turns.length}:${playState.outcome ?? 'none'}`,
  });

  if (playState.phase === 'lead') {
    return (
      <>
        <PreBattle
          gameId={SANDBOX_CHALLENGE_ID}
          team={context.team}
          trainer={context.trainer}
          ruleset={context.challenge.ruleset}
          lead={playState.lead}
          practice
          date={null}
          disabled={battle.busy}
          onLead={(slot) => onMove({ type: 'lead', idx: slot })}
          onStart={() => void battle.start()}
        />
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          onClick={onExit}
        >
          Back to the team builder
        </button>
      </>
    );
  }

  const result = resultFromState(playState);
  const last = playState.turns[playState.turns.length - 1]?.snapshot ?? battle.snapshot;
  const pips = (side: 'p' | 'r'): Pip[] =>
    (last?.[side] ?? []).map((mon) => (mon.fainted ? 'down' : 'standing'));
  return (
    <>
      <BattlePanel
        battle={battle}
        playState={playState}
        context={context}
        practice
        damageRanges={prefs.damageRanges}
        onFinished={onFinished}
      />
      {playState.phase === 'over' && !resultOpen && !battle.queue.playing ? (
        <button
          type="button"
          className="summit-button encore-focus-ring summit-panel__result"
          onClick={() => setResultOpen(true)}
        >
          See result
        </button>
      ) : null}
      <slots.ResultSheet
        open={resultOpen && playState.phase === 'over'}
        outcome={playState.outcome ?? 'lost'}
        forfeited={playState.forfeited}
        trainerName={context.trainer.name}
        playerPips={pips('p')}
        trainerPips={pips('r')}
        left={result?.left ?? 0}
        turns={result?.turns ?? last?.turn ?? 0}
        score={result ? battleScore(result) : null}
        streak={null}
        practice
        onReport={() => {
          setResultOpen(false);
          setReportOpen(true);
        }}
        onReplay={() => {
          setResultOpen(false);
          setReplayOpen(true);
        }}
        {...(battle.canUndo
          ? {
              onUndo: () => {
                setResultOpen(false);
                void battle.undo();
              },
            }
          : {})}
        onNewBattle={onExit}
        onHome={() => navigate('/')}
        onClose={() => setResultOpen(false)}
      />
      {replayOpen ? (
        <ReplayViewer
          playState={playState}
          context={context}
          content={content}
          onClose={() => setReplayOpen(false)}
        />
      ) : null}
      {reportOpen ? (
        <BattleReportSheet
          playState={playState}
          context={context}
          content={content}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </>
  );
}

function SandboxBuilder({ onStart }: { onStart: (config: SandboxConfig) => void }) {
  const { slots } = useSkin();
  const catalog = useMemo(() => sandboxCatalog(), []);
  // The launch pool first (Red's Gen 3 sets), whatever order the catalog lists.
  const [poolRef, setPoolRef] = useState(() =>
    ref(catalog.pools.find((p) => p.id === 'gen3-classic') ?? catalog.pools[0]!),
  );
  const pool = catalog.pools.find((p) => ref(p) === poolRef) ?? catalog.pools[0]!;
  const trainers = catalog.trainers.filter((t) => t.ruleset === pool.ruleset);
  // Red (the flagship) first when the pool's ruleset has him.
  const [preferredTrainerRef, setTrainerRef] = useState(() => {
    const first = trainers.find((t) => t.id === 'red') ?? trainers[0];
    return first ? ref(first) : '';
  });
  const trainer =
    trainers.find((candidate) => ref(candidate) === preferredTrainerRef) ?? trainers[0];
  const trainerRef = trainer ? ref(trainer) : '';
  const [picks, setPicks] = useState<string[]>([]);
  const [modifiers, setModifiers] = useState<Set<string>>(new Set());
  // Locally built and pasted sets join only this sandbox battle.
  const [custom, setCustom] = useState<CompiledSet[]>([]);
  const [building, setBuilding] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [savedTeams, setSavedTeams] = useState<SavedSandboxTeam[]>(() => listSandboxTeams());
  const [teamName, setTeamName] = useState('');
  const [vsTodayHint, setVsTodayHint] = useState<string | null>(null);
  const canBuild = pool.ruleset === CUSTOM_SET_RULESET;
  const available = [...custom, ...pool.sets];
  const selected = picks.flatMap((id) => available.find((set) => set.id === id) ?? []);

  const loadSaved = (team: SavedSandboxTeam) => {
    setPoolRef(team.poolRef);
    setPicks([...team.setIds]);
    setCustom([...team.custom]);
    setBuilding(false);
    setPasteOpen(false);
    setModifiers(new Set());
  };

  const onSaveTeam = () => {
    const name = teamName.trim();
    if (!name || picks.length !== 6) return;
    saveSandboxTeam({ name, poolRef, setIds: [...picks], custom: [...custom] });
    setSavedTeams(listSandboxTeams());
    setTeamName('');
  };

  const config = (seed: string): SandboxConfig => ({
    pool: poolRef,
    setIds: picks,
    trainer: trainerRef,
    modifiers: SANDBOX_MODIFIERS.filter((m) => modifiers.has(m.kind)).map(
      (m) => ({ kind: m.kind }) as SandboxConfig['modifiers'][number],
    ),
    lead: 0,
    seed,
    ...(custom.length ? { custom } : {}),
  });
  const problem = sandboxProblem(config('check'));
  const legality = rulesetLegalityHint(pool.ruleset, [
    ...(modifiers.has('inverse') ? ['inverse type chart'] : []),
  ]);

  const toggle = (id: string) =>
    setPicks((current) =>
      current.includes(id)
        ? current.filter((p) => p !== id)
        : current.length < 6
          ? [...current, id]
          : current,
    );

  return (
    <div className="summit-sandbox__builder">
      <div className="summit-sandbox__options">
        <label>
          Pool
          <select
            className="encore-focus-ring"
            value={poolRef}
            onChange={(e) => {
              setPoolRef(e.target.value);
              setPicks([]);
              setCustom([]);
              setBuilding(false);
              setPasteOpen(false);
            }}
          >
            {catalog.pools.map((p) => (
              <option key={ref(p)} value={ref(p)}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Trainer
          <select
            className="encore-focus-ring"
            value={trainerRef}
            onChange={(e) => setTrainerRef(e.target.value)}
          >
            {trainers.map((t) => (
              <option key={ref(t)} value={ref(t)}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="summit-sandbox__rules">
          <legend>Rules</legend>
          {SANDBOX_MODIFIERS.map((m) => (
            <label key={m.kind}>
              <input
                type="checkbox"
                checked={modifiers.has(m.kind)}
                onChange={(e) =>
                  setModifiers((current) => {
                    const next = new Set(current);
                    if (e.target.checked) next.add(m.kind);
                    else next.delete(m.kind);
                    return next;
                  })
                }
              />
              {m.label}
            </label>
          ))}
        </fieldset>
      </div>
      <div className="summit-sandbox__actions">
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          aria-expanded={pasteOpen}
          onClick={() => setPasteOpen((open) => !open)}
        >
          {pasteOpen ? 'Close Showdown paste' : 'Import or export Showdown paste'}
        </button>
      </div>
      {pasteOpen ? (
        <Suspense fallback={<p role="status">Loading team import and export.</p>}>
          <SandboxPaste
            key={poolRef}
            pool={pool}
            selected={selected}
            onImport={(sets) => {
              setBuilding(false);
              setCustom(sets);
              setPicks(sets.map((set) => set.id));
            }}
          />
        </Suspense>
      ) : null}
      <h2 className="summit-section-title" id="summit-sandbox-picks">
        Your team ({picks.length} of 6)
      </h2>
      <ul className="summit-sandbox__pool" aria-labelledby="summit-sandbox-picks">
        {available.map((set) => {
          const picked = picks.includes(set.id);
          return (
            <li key={set.id}>
              <button
                type="button"
                className="summit-sandbox__set encore-focus-ring"
                aria-pressed={picked}
                title={legality}
                disabled={!picked && picks.length >= 6}
                onClick={() => toggle(set.id)}
              >
                <slots.Sprite species={set.species} decorative />
                <span>{set.name ?? set.species}</span>
                {set.tags.includes('custom') ? (
                  <span className="summit-sandbox__custom">Custom</span>
                ) : null}
                {picked ? (
                  <span className="summit-sandbox__order">{picks.indexOf(set.id) + 1}</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      {canBuild && !building ? (
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          disabled={picks.length >= 6}
          onClick={() => setBuilding(true)}
        >
          Build a custom set
        </button>
      ) : null}
      {building ? (
        <Suspense fallback={<p role="status">Loading the set builder…</p>}>
          <SetBuilder
            id={`custom-${custom.length + 1}`}
            onCancel={() => setBuilding(false)}
            onAdd={(set) => {
              setCustom((list) => [...list, set]);
              setPicks((list) => (list.length < 6 ? [...list, set.id] : list));
              setBuilding(false);
              setPasteOpen(false);
            }}
          />
        </Suspense>
      ) : null}
      {picks.length === 6 ? (
        <section className="summit-sandbox__saved" aria-labelledby="summit-sandbox-save-title">
          <h2 id="summit-sandbox-save-title" className="summit-section-title">
            Save this team
          </h2>
          <p className="summit-sandbox__saved-lede">
            Stored on this device only. Saved teams are never uploaded.
          </p>
          <div className="summit-sandbox__saved-row">
            <label>
              Name
              <input
                className="encore-focus-ring"
                type="text"
                maxLength={48}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="My six"
              />
            </label>
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              disabled={!teamName.trim()}
              onClick={onSaveTeam}
            >
              Save locally
            </button>
          </div>
        </section>
      ) : null}
      {savedTeams.length ? (
        <section className="summit-sandbox__saved" aria-labelledby="summit-sandbox-teams-title">
          <h2 id="summit-sandbox-teams-title" className="summit-section-title">
            Saved teams
          </h2>
          <ul className="summit-sandbox__saved-list">
            {savedTeams.map((team) => {
              const savedPool = catalog.pools.find((candidate) => ref(candidate) === team.poolRef);
              const sets = [...(savedPool?.sets ?? []), ...team.custom].filter((set) =>
                team.setIds.includes(set.id),
              );
              const totals = sandboxTeamTotals(sets);
              return (
                <li key={team.id}>
                  <span>{team.name}</span>
                  <span className="summit-sandbox__totals">
                    {totals.types.join(' / ') || 'No types'} · Spe {totals.speed}
                  </span>
                  <button
                    type="button"
                    className="summit-button summit-button--quiet encore-focus-ring"
                    onClick={() => {
                      duplicateSandboxTeam(team.id);
                      setSavedTeams(listSandboxTeams());
                    }}
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="summit-button summit-button--quiet encore-focus-ring"
                    onClick={() => loadSaved(team)}
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="summit-button summit-button--quiet encore-focus-ring"
                    onClick={() => {
                      deleteSandboxTeam(team.id);
                      setSavedTeams(listSandboxTeams());
                    }}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      <div className="summit-sandbox__actions">
        <button
          type="button"
          className="summit-button encore-focus-ring"
          disabled={problem !== null}
          onClick={() => onStart(config(crypto.randomUUID()))}
        >
          Choose your lead
        </button>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          disabled={picks.length === 0}
          onClick={() => {
            const base = config('check');
            const vs = sandboxVsTodayConfig(
              {
                pool: base.pool,
                setIds: base.setIds,
                modifiers: base.modifiers,
                lead: base.lead,
                ...(base.custom?.length ? { custom: base.custom } : {}),
                seed: `practice-vs-today:${utcTodayIso()}:${crypto.randomUUID()}`,
              },
              utcTodayIso(),
            );
            if (!vs.ok) {
              setVsTodayHint(vs.error);
              return;
            }
            // X06: practice-only sandbox path - never official.
            setVsTodayHint(`Practice vs ${vs.trainerName} (not ranked).`);
            onStart(vs.config);
          }}
        >
          Fight today&apos;s trainer (practice)
        </button>
        {problem && picks.length > 0 ? <p className="summit-sandbox__hint">{problem}</p> : null}
        {vsTodayHint ? <p className="summit-sandbox__hint">{vsTodayHint}</p> : null}
      </div>
    </div>
  );
}

function SandboxInner({ game }: { game: string }) {
  const [access, setAccess] = useState<SandboxAccess>('loading');
  const [accessError, setAccessError] = useState(false);
  const [accessRetry, setAccessRetry] = useState(0);
  const [config, setConfig] = useState<SandboxConfig | null>(null);

  useEffect(() => {
    let cancelled = false;
    setAccess('loading');
    setAccessError(false);
    void import('../../lib/billing-api.js')
      .then(({ fetchEntitlement }) => fetchEntitlement())
      .then((e) => !cancelled && setAccess(sandboxAccess(e)))
      .catch(() => {
        if (!cancelled) setAccessError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [accessRetry]);

  return (
    <main className="summit summit-sandbox">
      <header className="summit-sandbox__header">
        <h1 className="summit-sandbox__title">Free battle</h1>
        <p className="summit-sandbox__lede">
          Any team from a pool against any trainer. Nothing is recorded or ranked.
        </p>
        <Link to={`/${game}`} className="summit-button summit-button--quiet encore-focus-ring">
          Back to today
        </Link>
      </header>
      {accessError ? (
        <section className="summit-notice" role="alert">
          <p>Could not check free battle access. Your daily battles are still available.</p>
          <button
            type="button"
            className="summit-button encore-focus-ring"
            onClick={() => setAccessRetry((value) => value + 1)}
          >
            Try again
          </button>
        </section>
      ) : access === 'loading' ? (
        <p role="status">Loading…</p>
      ) : access === 'locked' ? (
        <section className="summit-notice">
          <p>Free battles are part of Encore Premium.</p>
          <Link to="/premium" className="summit-button encore-focus-ring">
            See Premium
          </Link>
        </section>
      ) : config ? (
        <SandboxBattle key={config.seed} config={config} onExit={() => setConfig(null)} />
      ) : (
        <SandboxBuilder onStart={setConfig} />
      )}
    </main>
  );
}

/** `/summit/sandbox`: Summit's free battle builder (S11). */
export function SummitSandbox({ game }: { game: string }) {
  const { prefs } = useSummitPrefs();
  return (
    <SummitSkinProvider skinId={prefs.skin}>
      <div
        className={`summit-board${prefs.animations ? '' : ' summit-board--still'}`}
        data-speed={prefs.textSpeed}
      >
        <SandboxInner game={game} />
      </div>
    </SummitSkinProvider>
  );
}
