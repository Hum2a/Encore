import type { Snapshot } from '@encore/battle-engine';
import type { MessageEvent } from '@encore/game-summit';
import { useCallback, useEffect, useReducer } from 'react';
import { applyDelta, viewFromSnapshot, type BattleView } from './battle-view.js';

/**
 * Plays a turn's messages one at a time. Quiet events (HP drains and other
 * bookkeeping) are applied with the next visible message, so the stage moves
 * in step with the text. When a batch drains, the record's snapshot replaces
 * the derived view (the engine is always the authority).
 */
export interface QueueState {
  view: BattleView | null;
  pending: MessageEvent[];
  current: MessageEvent | null;
  /** Snapshot to adopt once the batch has played. */
  final: Snapshot | null;
  /** Every visible message so far (the collapsible log). */
  log: MessageEvent[];
  /** Whole-batch text for the live region (screen readers never miss a message). */
  announcement: string;
  assertive: boolean;
}

export type QueueAction =
  | { type: 'reset'; snapshot: Snapshot | null }
  | { type: 'push'; events: MessageEvent[]; final: Snapshot; instant?: boolean }
  | { type: 'advance' }
  | { type: 'skip' }
  | { type: 'skipTurn' };

/** Shown in the text box. Turn markers only go to the log. */
const visible = (event: MessageEvent) =>
  event.kind !== 'quiet' && event.kind !== 'turn' && event.text !== '';
const logged = (event: MessageEvent) => visible(event) || event.kind === 'turn';

export const EMPTY_QUEUE: QueueState = {
  view: null,
  pending: [],
  current: null,
  final: null,
  log: [],
  announcement: '',
  assertive: false,
};

function step(state: QueueState): QueueState {
  let view = state.view;
  const pending = [...state.pending];
  const turns: MessageEvent[] = [];
  while (pending.length) {
    const event = pending.shift()!;
    if (view) view = applyDelta(view, event.snapshotDelta);
    if (visible(event)) {
      return { ...state, view, pending, current: event, log: [...state.log, ...turns, event] };
    }
    if (logged(event)) turns.push(event);
  }
  // Batch done: adopt the authoritative snapshot (keeping weather and screens).
  return {
    ...state,
    view: state.final ? viewFromSnapshot(state.final, view) : view,
    pending: [],
    final: null,
    log: [...state.log, ...turns],
  };
}

export function queueReducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case 'reset':
      return {
        ...EMPTY_QUEUE,
        view: action.snapshot ? viewFromSnapshot(action.snapshot, state.view) : null,
        log: state.log,
      };
    case 'push': {
      const shown = action.events.filter(visible);
      const next: QueueState = {
        ...state,
        pending: [...state.pending, ...action.events],
        final: action.final,
        announcement: shown.map((e) => e.text).join(' '),
        assertive: shown.some((e) => e.kind === 'faint' || e.kind === 'end'),
      };
      return action.instant ? queueReducer(next, { type: 'skip' }) : step(next);
    }
    case 'advance':
      return state.pending.length || state.final ? step(state) : state;
    case 'skip': {
      let next = state;
      for (let guard = 0; (next.pending.length || next.final) && guard < 10_000; guard++) {
        next = step(next);
      }
      return next;
    }
    case 'skipTurn': {
      let next = state;
      for (let guard = 0; (next.pending.length || next.final) && guard < 10_000; guard++) {
        if (next.pending[0]?.kind === 'turn') {
          next = step(next);
          break;
        }
        next = step(next);
      }
      return next;
    }
  }
}

/** Milliseconds a message stays on screen when auto-advancing. */
export const MESSAGE_MS = { normal: 1100, fast: 450, turbo: 180 } as const;

/** Battle speeds in the order the speed button cycles through them. */
export const SPEEDS = [
  { id: 'normal', label: '1×' },
  { id: 'fast', label: '2×' },
  { id: 'turbo', label: '4×' },
] as const;

export interface MessageQueueOptions {
  textSpeed: 'normal' | 'fast' | 'turbo';
  autoAdvance: boolean;
}

export function useMessageQueue(options: MessageQueueOptions) {
  const [state, dispatch] = useReducer(queueReducer, EMPTY_QUEUE);
  const playing = state.pending.length > 0 || state.final !== null;
  const shown = state.current;

  useEffect(() => {
    if (!playing || !options.autoAdvance) return;
    const timer = setTimeout(() => dispatch({ type: 'advance' }), MESSAGE_MS[options.textSpeed]);
    return () => clearTimeout(timer);
  }, [playing, shown, options.autoAdvance, options.textSpeed]);

  return {
    state,
    /** True while messages are still playing (menus stay disabled). */
    playing,
    pending: state.pending.filter(visible).length,
    reset: useCallback((snapshot: Snapshot | null) => dispatch({ type: 'reset', snapshot }), []),
    push: useCallback(
      (events: MessageEvent[], final: Snapshot, instant?: boolean) =>
        dispatch({ type: 'push', events, final, ...(instant ? { instant } : {}) }),
      [],
    ),
    advance: useCallback(() => dispatch({ type: 'advance' }), []),
    skip: useCallback(() => dispatch({ type: 'skip' }), []),
    skipTurn: useCallback(() => dispatch({ type: 'skipTurn' }), []),
  };
}
