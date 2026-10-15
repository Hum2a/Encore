import { useSummitPrefs } from '../../lib/game-prefs.js';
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
import { moveHotkeyIndex, switchDisabledHint, switchHotkeySlot } from './battle-input.js';
import { BattleScreen } from './battle-screen.js';
import { viewFromSnapshot } from './battle-view.js';
import { useSkin } from './slots/registry.js';
import { lockMessage } from './summit-helpers.js';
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
  const [logOpen, setLogOpen] = useState<boolean | null>(null);
  const { prefs, updatePrefs } = useSummitPrefs();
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
  const view = queue.state.view ?? (snapshot ? viewFromSnapshot(snapshot) : null);
  const generation = getRuleset(context.challenge.ruleset).generation;
  const playing = queue.playing;
  const needSwitch = !!snapshot?.needSwitch;
  const menuDisabled =
    battle.busy || playing || battle.readOnly || battle.status !== 'ready' || needSwitch;
  const seen = useMemo(() => seenSlots(playState, snapshot), [playState, snapshot]);

  // A faint needs a switch: open the sheet once the messages have played.
  useEffect(() => {
    if (needSwitch && !playing && battle.status === 'ready') setSwitchOpen(true);
  }, [needSwitch, playing, battle.status]);

  // Hand focus back to the first move when the menu becomes usable again.
  const wasDisabled = useRef(menuDisabled);
  useEffect(() => {
    if (wasDisabled.current && !menuDisabled) {
      root.current?.querySelector<HTMLButtonElement>('.summit-move:not(:disabled)')?.focus();
    }
    wasDisabled.current = menuDisabled;
  }, [menuDisabled]);

  // Keep the newest messages in view in the side log.
  const logLength = queue.state.log.length;
  useEffect(() => {
    const list = logEnd.current;
    if (list && wide) list.scrollTop = list.scrollHeight;
  }, [logLength, wide]);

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
    return (
      <p className="summit-panel__status" role="status">
        {battle.status === 'error' ? 'The battle could not start.' : 'Loading the battle engine…'}
      </p>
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
  const youLeft = view.p.filter((m) => !m.fainted).length;
  const foeLeft = view.r.filter((m) => !m.fainted).length;

  return (
    <div className="summit-panel" ref={root} onKeyDown={onKeyDown}>
      {battle.readOnly ? (
        <p className="summit-notice" role="status">
          {lockMessage(battle.lock)}
        </p>
      ) : null}
      {battle.notice ? (
        <p className="summit-notice" role="status">
          {battle.notice}
        </p>
      ) : null}
      {battle.fault ? (
        <div className="summit-notice summit-notice--error" role="alert">
          <p>Something went wrong in the battle engine ({battle.fault.code}).</p>
          <button type="button" className="summit-button encore-focus-ring" onClick={battle.reload}>
            Reload battle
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
      />
      <div className="summit-panel__bar">
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          onClick={() => setTeamOpen(true)}
        >
          Team
        </button>
        <button
          type="button"
          className="summit-button summit-button--quiet summit-speed encore-focus-ring"
          onClick={cycleSpeed}
          aria-label={`Battle speed ${speed.label}. Change speed`}
        >
          <span aria-hidden="true">{'▶▶'}</span> {speed.label}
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
      <details
        className={`summit-log${wide ? ' summit-log--side' : ''}`}
        open={logOpen ?? wide}
        onToggle={(event) => setLogOpen(event.currentTarget.open)}
      >
        <summary className="encore-focus-ring">
          Battle log: turn {view.turn}, you {youLeft} left, {context.trainer.name} {foeLeft} left
        </summary>
        <ol className="summit-log__turns" ref={logEnd}>
          {groupLog(queue.state.log).map(([turn, lines]) => (
            <li key={turn}>
              <span className="summit-log__turn">{turn === 0 ? 'Start' : `Turn ${turn}`}</span>
              <ul>
                {lines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </details>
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
        party={view.p.map((mon) => ({
          ...mon,
          active: mon.slot === view.pa,
          types: context.team[mon.slot]?.types ?? [],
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
                {practice
                  ? 'This is practice, so nothing is recorded.'
                  : "Ends today's attempt and resets your streak. This cannot be undone."}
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
