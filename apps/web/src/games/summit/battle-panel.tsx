import { collapseOpenPref, useSummitPrefs } from '../../lib/game-prefs.js';
import { useMediaQuery } from '../../lib/use-media-query.js';
import { SPEEDS } from './use-message-queue.js';
import {
  getRuleset,
  summitText,
  type puzzleContext,
  type SummitPlayState,
} from '@encore/game-summit';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { track } from '../../lib/analytics.js';
import { engineRecoveryCopy, staleChunkReloadTried, turnSummaryText } from './a11y-helpers.js';
import { moveHotkeyIndex, switchDisabledHint, switchHotkeySlot } from './battle-input.js';
import { BattleLogList } from './battle-log-list.js';
import { BattleScreen } from './battle-screen.js';
import { retrySummitEngineModule } from './engine.js';
import { loadLockDeviceHint, useSummitQolPrefs } from './qol-local.js';
import {
  lastFoeMoveName,
  lockCopy,
  officialGiveUpCopy,
  practiceGiveUpCopy,
  resistSummary,
  trickRoomFromLog,
} from './qol-wave.js';
import { viewFromSnapshot } from './battle-view.js';
import { denseTurnLine } from './delight-helpers.js';
import { useSkin } from './slots/registry.js';
import { groupLog, seenSlots } from './summit-helpers.js';
import type { BattleController } from './use-battle.js';

export interface BattlePanelProps {
  battle: BattleController;
  playState: SummitPlayState;
  context: ReturnType<typeof puzzleContext>;
  practice: boolean;
  damageRanges: boolean;
  /** Called once the result should be shown (after the last message played). */
  onFinished: () => void;
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);

/** Pause after a faint before the forced switch sheet (phones); skipped when reduced motion. */
const FAINT_SWITCH_DELAY_MS = 650;

export function BattlePanel({
  battle,
  playState,
  context,
  practice,
  damageRanges,
  onFinished,
}: BattlePanelProps) {
  const { slots, skin } = useSkin();
  const root = useRef<HTMLDivElement>(null);
  const { queue, snapshot } = battle;
  const [switchOpen, setSwitchOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const { prefs, updatePrefs } = useSummitPrefs();
  const qol = useSummitQolPrefs();
  const [logOpen, setLogOpen] = useState<boolean | null>(() => {
    const saved = collapseOpenPref(prefs, 'battleLog');
    return saved !== undefined ? saved : null;
  });
  const [switchDelayReady, setSwitchDelayReady] = useState(true);
  const speedIndex = Math.max(
    0,
    SPEEDS.findIndex((s) => s.id === prefs.textSpeed),
  );
  const speed = SPEEDS[speedIndex]!;
  const cycleSpeed = () => updatePrefs({ textSpeed: SPEEDS[(speedIndex + 1) % SPEEDS.length]!.id });
  // Wide screens keep the move log open beside the battle.
  const wide = useMediaQuery('(min-width: 72rem)');
  const logEnd = useRef<HTMLOListElement>(null);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [logDrawerOpen, setLogDrawerOpen] = useState(false);
  const [turnLive, setTurnLive] = useState('');
  const lastTurnLive = useRef('');
  const view = queue.state.view ?? (snapshot ? viewFromSnapshot(snapshot) : null);
  const generation = getRuleset(context.challenge.ruleset).generation;
  const playing = queue.playing;
  const needSwitch = !!snapshot?.needSwitch;
  const menuDisabled =
    battle.busy || playing || battle.readOnly || battle.status !== 'ready' || needSwitch;
  const seen = useMemo(() => seenSlots(playState, snapshot), [playState, snapshot]);
  const denseLine = useMemo(() => {
    if (!playing) return null;
    const batch = [...(queue.state.current ? [queue.state.current] : []), ...queue.state.pending];
    return denseTurnLine(batch);
  }, [playing, queue.state.current, queue.state.pending]);
  const logGroups = useMemo(() => groupLog(queue.state.log), [queue.state.log]);
  const recovery = useMemo(() => {
    if (!battle.fault) return null;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return engineRecoveryCopy(battle.fault.code, {
      offline,
      reloadAlreadyTried: staleChunkReloadTried(),
    });
  }, [battle.fault]);

  useEffect(() => {
    const saved = collapseOpenPref(prefs, 'battleLog');
    if (saved !== undefined) setLogOpen(saved);
  }, [prefs]);

  // Brief pause after a faint before the forced switch sheet (B14).
  useEffect(() => {
    if (!needSwitch) {
      setSwitchDelayReady(true);
      return;
    }
    if (playing || battle.status !== 'ready') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    if (reduced) {
      setSwitchDelayReady(true);
      return;
    }
    setSwitchDelayReady(false);
    const timer = window.setTimeout(() => setSwitchDelayReady(true), FAINT_SWITCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [needSwitch, playing, battle.status]);

  // A faint needs a switch: open the sheet once messages have played and the delay elapsed.
  useEffect(() => {
    if (needSwitch && !playing && battle.status === 'ready' && switchDelayReady) {
      setSwitchOpen(true);
    }
  }, [needSwitch, playing, battle.status, switchDelayReady]);

  // Hand focus back to the first move when the menu becomes usable again.
  const wasDisabled = useRef(menuDisabled);
  useEffect(() => {
    if (wasDisabled.current && !menuDisabled) {
      root.current?.querySelector<HTMLButtonElement>('.summit-move:not(:disabled)')?.focus();
    }
    wasDisabled.current = menuDisabled;
  }, [menuDisabled]);

  // Keep the newest messages in view in the side log / drawer.
  const logLength = queue.state.log.length;
  useEffect(() => {
    const list = logEnd.current;
    if (list && (wide || logDrawerOpen)) list.scrollTop = list.scrollHeight;
  }, [logLength, wide, logDrawerOpen]);

  // Screen-reader turn summary after messages for a turn have settled (M07).
  useEffect(() => {
    if (playing) return;
    const text = turnSummaryText(logGroups);
    if (text && text !== lastTurnLive.current) {
      lastTurnLive.current = text;
      setTurnLive(text);
    }
  }, [playing, logGroups]);

  // The battle is over once the final messages have played.
  useEffect(() => {
    if (playState.phase === 'over' && !playing) onFinished();
  }, [playState.phase, playing, onFinished]);

  const allowedSwitches = snapshot?.switches ?? [];
  const switchHint = switchDisabledHint({
    canSwitch: !!snapshot?.canSwitch,
    needSwitch,
    playing,
    busy: battle.busy,
    readOnly: battle.readOnly,
    battleReady: battle.status === 'ready',
    allowed: allowedSwitches,
    party: view
      ? view.p.map((mon) => ({ fainted: mon.fainted, active: mon.slot === view.pa }))
      : [],
  });

  const pickSwitch = (slot: number) => {
    setSwitchOpen(false);
    setTeamOpen(false);
    void battle.choose({ type: 'switch', idx: slot });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return;

    if (event.key === 'Escape' && switchOpen && needSwitch) {
      event.preventDefault();
      return;
    }

    const switchSlot = switchHotkeySlot(event.key, event.shiftKey, allowedSwitches);
    if (switchSlot !== null && (switchOpen || (!menuDisabled && snapshot?.canSwitch))) {
      event.preventDefault();
      if (switchOpen || teamOpen) pickSwitch(switchSlot);
      else if (!switchOpen && snapshot?.canSwitch) pickSwitch(switchSlot);
      return;
    }

    const moveIdx = moveHotkeyIndex(event.key);
    if (moveIdx !== null && !switchOpen && !teamOpen && !menuDisabled) {
      const move = snapshot?.moves[moveIdx];
      if (move && !move.disabled) {
        event.preventDefault();
        void battle.choose({ type: 'move', idx: moveIdx });
      }
      return;
    }

    if (
      (event.key === 's' || event.key === 'S') &&
      !switchOpen &&
      !menuDisabled &&
      snapshot?.canSwitch
    ) {
      event.preventDefault();
      setSwitchOpen(true);
    } else if (event.key === 'Enter' && playing && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      queue.advance();
    }
  };

  if (!view) {
    const loadingFault =
      battle.status === 'error' && battle.fault
        ? engineRecoveryCopy(battle.fault.code, {
            offline: typeof navigator !== 'undefined' && navigator.onLine === false,
            reloadAlreadyTried: staleChunkReloadTried(),
          })
        : null;
    return (
      <div className="summit-a11y-skeleton" role="status" aria-busy={battle.status !== 'error'}>
        <div className="summit-a11y-skeleton__stage" aria-hidden="true" />
        <div className="summit-a11y-skeleton__controls" aria-hidden="true" />
        {loadingFault ? (
          <div className="summit-notice summit-notice--error" role="alert">
            <p>
              <strong>{loadingFault.title}</strong> {loadingFault.body}
            </p>
            <button
              type="button"
              className="summit-button encore-focus-ring"
              onClick={() => {
                const retry = retrySummitEngineModule();
                if (retry !== 'page') battle.reload();
              }}
            >
              {loadingFault.action}
            </button>
          </div>
        ) : (
          <p className="summit-panel__status">
            {battle.status === 'error'
              ? 'The battle could not start.'
              : 'Loading the battle engine…'}
          </p>
        )}
      </div>
    );
  }

  const describeMove = (id: string) => summitText.describe(context.challenge.ruleset, 'moves', id);
  const describeAny = (kind: 'species' | 'abilities' | 'items' | 'moves', id: string) =>
    summitText.describe(context.challenge.ruleset, kind, id);
  const forecastFor = (idx: number) => {
    if (!damageRanges || !battle.forecast) return null;
    const hit = battle.forecast.find((f) => f.idx === idx);
    return hit ? { min: hit.percentMin, max: hit.percentMax } : null;
  };
  const effectivenessFor = (idx: number) => {
    if (!battle.forecast) return null;
    const hit = battle.forecast.find((f) => f.idx === idx);
    return hit ? hit.effectiveness : null;
  };
  const youLeft = view.p.filter((m) => !m.fainted).length;
  const foeLeft = view.r.filter((m) => !m.fainted).length;
  const logLines = logGroups.flatMap(([, lines]) => lines);
  const trickRoom = trickRoomFromLog(logLines);
  const foeNames = context.trainer.team.map((set) => set.name ?? set.species);
  const foeMove = lastFoeMoveName(logLines, foeNames);
  const foeMoveType =
    context.trainer.team.flatMap((set) => set.moves).find((move) => move.name === foeMove)?.type ??
    null;
  const resistNote = resistSummary(
    view.p.map((mon) => ({
      name: mon.name,
      fainted: mon.fainted,
      types: context.team[mon.slot]?.types ?? [],
      ...(context.team[mon.slot] ? { set: context.team[mon.slot] } : {}),
    })),
    generation,
    foeMoveType,
  );
  const logNames = [...view.p, ...view.r].map((mon) => mon.name);
  const scrollToKo = (name: string) => {
    if (!wide) setLogDrawerOpen(true);
    window.setTimeout(() => {
      const node = document.querySelector(`[data-ko="${CSS.escape(name)}"]`);
      node?.scrollIntoView({ block: 'nearest' });
    }, 40);
  };

  return (
    <div className="summit-panel" ref={root} onKeyDown={onKeyDown}>
      {battle.readOnly && battle.lock !== 'none' ? (
        <div className="summit-notice summit-notice--lock" role="status">
          <p>{lockCopy(battle.lock, loadLockDeviceHint())}</p>
          {battle.lock === 'taken' ? (
            <button
              type="button"
              className="summit-button encore-focus-ring"
              onClick={battle.takeover}
            >
              Take over this tab
            </button>
          ) : null}
        </div>
      ) : null}
      {battle.notice ? (
        <p className="summit-notice" role="status">
          {battle.notice}
        </p>
      ) : null}
      {battle.fault && recovery ? (
        <div className="summit-notice summit-notice--error" role="alert">
          <p>
            <strong>{recovery.title}</strong> {recovery.body}
          </p>
          <button
            type="button"
            className="summit-button encore-focus-ring"
            onClick={() => {
              const retry = retrySummitEngineModule();
              if (retry !== 'page') battle.reload();
            }}
          >
            {recovery.action}
          </button>
          {battle.reportProblem ? (
            <a
              className="summit-button summit-button--quiet encore-focus-ring"
              href="/contact?topic=summit"
              onClick={() => track('summit_report_viewed', { code: battle.fault?.code ?? null })}
            >
              Report a problem
            </a>
          ) : null}
        </div>
      ) : null}
      <div
        className="summit-a11y-turn-live summit-visually-hidden"
        aria-live="polite"
        aria-atomic="true"
      >
        {turnLive}
      </div>
      <BattleScreen
        view={view}
        location={context.location}
        trainerName={context.trainer.name}
        team={context.team}
        foeTeam={context.trainer.team}
        seen={seen}
        generation={generation}
        message={{
          text: queue.state.current?.text ?? '',
          announcement: queue.state.announcement,
          assertive: queue.state.assertive,
          pending: queue.pending,
          playing,
          denseLine,
        }}
        moves={snapshot?.moves ?? []}
        disabled={menuDisabled}
        onChoose={(idx) => void battle.choose({ type: 'move', idx })}
        onAdvance={queue.advance}
        onOpenSwitch={() => setSwitchOpen(true)}
        canSwitch={!!snapshot?.canSwitch}
        switchHint={switchHint}
        describeMove={describeMove}
        damageRange={forecastFor}
        moveEffectiveness={effectivenessFor}
        showMoveForecast={damageRanges}
        trickRoom={trickRoom}
        onFaintedPip={scrollToKo}
      />
      <div className="summit-panel__bar summit-touch-bar">
        {!wide ? (
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring summit-log-drawer-trigger"
            aria-expanded={logDrawerOpen}
            aria-controls="summit-log-drawer"
            onClick={() => setLogDrawerOpen(true)}
          >
            Battle log
          </button>
        ) : null}
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          onClick={() => setTeamOpen(true)}
        >
          Team
        </button>
        <button
          type="button"
          className={`summit-button summit-button--quiet summit-speed encore-focus-ring summit-speed--${prefs.textSpeed}`}
          onClick={cycleSpeed}
          aria-label={`Text speed ${speed.label}. Change speed`}
          aria-pressed
          title={`Text speed ${speed.label}. Click to cycle.`}
        >
          <span className="summit-speed__mark" aria-hidden="true">
            {prefs.textSpeed === 'turbo' ? '4×' : speed.label}
          </span>
          <span className="summit-speed__name">
            {prefs.textSpeed === 'turbo' ? 'Turbo' : speed.label}
          </span>
        </button>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          aria-pressed={qol.prefs.battleDensity === 'compact'}
          onClick={() =>
            qol.update({
              battleDensity: qol.prefs.battleDensity === 'compact' ? 'comfortable' : 'compact',
            })
          }
        >
          {qol.prefs.battleDensity === 'compact' ? 'Compact layout' : 'Comfortable layout'}
        </button>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          aria-pressed={qol.prefs.hpNumericPercent}
          onClick={() => qol.update({ hpNumericPercent: !qol.prefs.hpNumericPercent })}
        >
          {qol.prefs.hpNumericPercent ? 'HP percent on' : 'HP percent off'}
        </button>
        {battle.waiting ? (
          <span className="summit-panel__waiting" role="status">
            {'Waiting for the battle engine…'}
          </span>
        ) : null}
        {playing ? (
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={(event) => {
              if (event.shiftKey) queue.skip();
              else queue.skipTurn();
            }}
            title="Hold the text box to advance quickly. Shift+click skips all remaining messages."
          >
            Skip turn text
          </button>
        ) : null}
        <button
          type="button"
          className="summit-button summit-button--danger encore-focus-ring"
          disabled={battle.readOnly || playState.phase !== 'battle' || needSwitch || battle.busy}
          onClick={() => setConfirmGiveUp(true)}
        >
          Give up
        </button>
        {practice ? (
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            disabled={!battle.canUndo || playing}
            onClick={() => void battle.undo()}
          >
            Undo turn
          </button>
        ) : null}
      </div>
      {wide ? (
        <details
          className="summit-log summit-log--side"
          open={logOpen ?? true}
          onToggle={(event) => {
            const open = event.currentTarget.open;
            setLogOpen(open);
            updatePrefs({ collapseOpen: { ...prefs.collapseOpen, battleLog: open } });
          }}
        >
          <summary className="encore-focus-ring">
            Battle log: turn {view.turn}, you {youLeft} left, {context.trainer.name} {foeLeft} left
          </summary>
          <BattleLogList groups={logGroups} listRef={logEnd} names={logNames} />
        </details>
      ) : null}
      {!wide && logDrawerOpen ? (
        <div
          className="summit-log-drawer-backdrop"
          onClick={() => setLogDrawerOpen(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setLogDrawerOpen(false);
          }}
        >
          <div
            id="summit-log-drawer"
            className="summit-log-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="summit-log-drawer-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                setLogDrawerOpen(false);
              }
            }}
          >
            <div className="summit-log-drawer__header">
              <h2 id="summit-log-drawer-title" className="summit-log-drawer__title">
                Battle log
              </h2>
              <p className="summit-log-drawer__meta">
                Turn {view.turn} - you {youLeft} left, {context.trainer.name} {foeLeft} left
              </p>
              <button
                type="button"
                className="summit-button summit-button--quiet encore-focus-ring"
                autoFocus
                onClick={() => setLogDrawerOpen(false)}
              >
                Close
              </button>
            </div>
            <BattleLogList groups={logGroups} listRef={logEnd} names={logNames} />
          </div>
        </div>
      ) : null}
      <slots.SwitchSheet
        open={switchOpen || teamOpen}
        forced={switchOpen && needSwitch}
        mode={switchOpen ? 'switch' : 'view'}
        summary={(slot) =>
          context.team[slot] ? (
            <slots.TeamCard
              set={context.team[slot]}
              describe={describeAny}
              spriteStyle={skin.spriteStyle}
              compact
            />
          ) : null
        }
        spriteStyle={skin.spriteStyle}
        allowed={switchOpen ? (snapshot?.switches ?? []) : []}
        resistNote={resistNote}
        party={view.p.map((mon) => ({
          ...mon,
          active: mon.slot === view.pa,
          types: context.team[mon.slot]?.types ?? [],
          speed: context.team[mon.slot]?.stats.spe ?? 0,
        }))}
        onPick={pickSwitch}
        onClose={() => {
          setSwitchOpen(false);
          setTeamOpen(false);
        }}
      />
      {confirmGiveUp ? (
        <div
          className="encore-sheet-backdrop summit-sheet-backdrop"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setConfirmGiveUp(false);
          }}
        >
          <div
            className="encore-sheet"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="summit-giveup-title"
          >
            <div className="encore-sheet__header">
              <h2 className="encore-sheet__title" id="summit-giveup-title">
                Give up?
              </h2>
              <p className="encore-sheet__lede">
                {practice ? practiceGiveUpCopy() : officialGiveUpCopy()}
              </p>
            </div>
            <div className="summit-result__actions">
              <button
                type="button"
                className="summit-button summit-button--danger encore-focus-ring"
                onClick={() => {
                  setConfirmGiveUp(false);
                  battle.forfeit();
                }}
              >
                Give up
              </button>
              <button
                type="button"
                className="summit-button summit-button--quiet encore-focus-ring"
                autoFocus
                onClick={() => setConfirmGiveUp(false)}
              >
                Keep battling
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
