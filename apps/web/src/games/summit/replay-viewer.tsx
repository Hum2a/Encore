import type { Snapshot } from '@encore/battle-engine';
import {
  playSetup,
  createTranslator,
  getRuleset,
  type ClearedBattle,
  type ContentRegistry,
  type puzzleContext,
  type SummitPlayState,
} from '@encore/game-summit';
import { useEffect, useRef, useState } from 'react';
import { BattleScreen } from './battle-screen.js';
import { viewFromSnapshot } from './battle-view.js';
import { takeBattleClient, type BattleClientLike } from './engine.js';
import { useSkin } from './slots/registry.js';

interface Frame {
  snapshot: Snapshot;
  messages: string[];
}

export interface ReplayViewerProps {
  playState: SummitPlayState;
  context: ReturnType<typeof puzzleContext>;
  onClose: () => void;
  /** Called if the stored journal no longer matches the engine. */
  onRejected?: () => void;
  /** Shows a Battle report button. */
  onReport?: () => void;
  content?: ContentRegistry;
  clientFactory?: () => { client: Promise<BattleClientLike>; started: number };
}

async function resimBattle(
  clientFactory: () => { client: Promise<BattleClientLike>; started: number },
  state: SummitPlayState,
  content: ContentRegistry | undefined,
  turns: ClearedBattle['turns'],
  translate: (lines: string[]) => string[],
): Promise<{ frames: Frame[]; cleared: ClearedBattle }> {
  const client = await clientFactory().client;
  try {
    const initial = await client.init(playSetup(state, content));
    const frames: Frame[] = [{ snapshot: initial.state, messages: translate(initial.protocol) }];
    const recorded: Array<ClearedBattle['turns'][number]> = [];
    for (const turn of turns) {
      const step = await client.choose(turn.action);
      if (turn.logHash >= 0 && step.record?.logHash !== turn.logHash) {
        throw new Error('replay_rejected');
      }
      if (!step.record) throw new Error('replay_rejected');
      recorded.push(step.record);
      frames.push({ snapshot: step.state, messages: translate(step.protocol) });
    }
    return { frames, cleared: { lead: state.lead, turns: recorded } };
  } finally {
    void client.dispose().catch(() => {});
  }
}

/** Re-simulate a finished journal locally (one worker step per action) and scrub through it. */
export function ReplayViewer({
  playState,
  context,
  onClose,
  onRejected,
  onReport,
  content,
  clientFactory,
}: ReplayViewerProps) {
  const { slots } = useSkin();
  const [frames, setFrames] = useState<Frame[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const dialog = useRef<HTMLDivElement>(null);
  const factory = clientFactory ?? takeBattleClient;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const translator = createTranslator({
          trainerName: context.trainer.name,
          generation: getRuleset(context.challenge.ruleset).generation,
        });
        const text = (lines: string[]) =>
          translator
            .translate(lines)
            .filter((e) => e.kind !== 'quiet' && e.kind !== 'turn' && e.text)
            .map((e) => e.text);

        // Gauntlets: re-sim prior battles so carry-over HP/PP matches the share.
        const prior: ClearedBattle[] = [];
        for (const battle of playState.cleared ?? []) {
          const setupState: SummitPlayState = {
            ...playState,
            cleared: prior,
            lead: battle.lead,
            turns: [],
            phase: 'battle',
            outcome: null,
            forfeited: false,
            voidReason: null,
          };
          const step = await resimBattle(factory, setupState, content, battle.turns, text);
          prior.push(step.cleared);
          if (cancelled) return;
        }

        const current: SummitPlayState = {
          ...playState,
          cleared: prior,
        };
        const { frames: out } = await resimBattle(
          factory,
          current,
          content,
          playState.turns,
          text,
        );
        if (!cancelled) setFrames(out);
      } catch (error) {
        if (cancelled) return;
        setFailed('This battle could not be replayed with the current battle engine.');
        if ((error as Error).message === 'replay_rejected') onRejected?.();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    playState,
    context.trainer.name,
    context.challenge.ruleset,
    factory,
    onRejected,
    content,
  ]);

  useEffect(() => {
    dialog.current?.focus();
  }, []);

  useEffect(() => {
    if (!playing || !frames) return;
    if (position >= frames.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setPosition((p) => p + 1), 1400 / speed);
    return () => clearTimeout(timer);
  }, [playing, position, frames, speed]);

  const frame = frames?.[position];
  return (
    <div
      className="encore-sheet-backdrop summit-sheet-backdrop"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
    >
      <div
        className="encore-sheet summit-replay-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="summit-replay-title"
        tabIndex={-1}
        ref={dialog}
      >
        <div className="encore-sheet__header">
          <h2 className="encore-sheet__title" id="summit-replay-title">
            Replay
          </h2>
        </div>
        {failed ? (
          <p role="alert">{failed}</p>
        ) : !frames || !frame ? (
          <p role="status">Rebuilding the battle{'…'}</p>
        ) : (
          <>
            <BattleScreen
              view={viewFromSnapshot(frame.snapshot)}
              location={context.location}
              trainerName={context.trainer.name}
              team={context.team}
              foeTeam={context.trainer.team}
              seen={new Set(frames.slice(0, position + 1).map((f) => f.snapshot.ra))}
              generation={getRuleset(context.challenge.ruleset).generation}
              message={{
                text: frame.messages.at(-1) ?? '',
                announcement: frame.messages.join(' '),
                assertive: false,
                pending: 0,
              }}
              moves={[]}
              disabled
              canSwitch={false}
            />
            <slots.ReplayScrubber
              length={frames.length - 1}
              position={position}
              playing={playing}
              speed={speed}
              onPlay={() => {
                if (position >= frames.length - 1) setPosition(0);
                setPlaying(true);
              }}
              onPause={() => setPlaying(false)}
              onSeek={(next) => {
                setPlaying(false);
                setPosition(next);
              }}
              onSpeed={setSpeed}
            />
            <ul className="summit-replay__messages" aria-label="This turn">
              {frame.messages.map((message, i) => (
                <li key={i}>{message}</li>
              ))}
            </ul>
          </>
        )}
        {onReport && frames ? (
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={onReport}
          >
            Battle report
          </button>
        ) : null}
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}
