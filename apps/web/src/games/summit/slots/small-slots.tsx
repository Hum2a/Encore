import type { ReactNode } from 'react';
import { PartyPips } from './party-pips.js';
import { TrainerSprite } from './sprite.js';

export interface TrainerCardProps {
  name: string;
  spriteId: string;
  location: string;
  line?: string;
}

export function TrainerCard({ name, spriteId, location, line }: TrainerCardProps) {
  return (
    <div className="summit-trainercard">
      <TrainerSprite spriteId={spriteId} name={name} scale={1} />
      <div>
        <p className="summit-trainercard__name">{name}</p>
        <p className="summit-trainercard__location">{location}</p>
        {line ? <p className="summit-trainercard__line">&ldquo;{line}&rdquo;</p> : null}
      </div>
    </div>
  );
}

export interface LeaderboardRowProps {
  rank: number;
  name: string;
  /** Your team standing or knocked out (six pips). */
  pips: ReadonlyArray<'standing' | 'down' | 'unknown'>;
  turns: number;
  score: number;
  me?: boolean;
  /** The coach was used for this result (S12). */
  coached?: boolean;
  /** Tap target: the row toggles its details (breakdown, replay). */
  expanded?: boolean;
  onToggle?: () => void;
  details?: ReactNode;
}

/** One Today row: rank, name, six pips, turns (in the details on phones) and score. */
export function LeaderboardRow(props: LeaderboardRowProps) {
  const { rank, name, pips, turns, score, me, expanded = false } = props;
  const id = `summit-lbrow-${rank}`;
  return (
    <li className={`summit-lbrow${me ? ' summit-lbrow--me' : ''}`}>
      <button
        type="button"
        className="summit-lbrow__main encore-focus-ring"
        aria-expanded={props.details ? expanded : undefined}
        aria-controls={props.details ? id : undefined}
        onClick={props.onToggle}
      >
        <span className="summit-lbrow__rank">{rank}</span>
        <span className="summit-lbrow__name">
          {name}
          {props.coached ? (
            <span className="summit-lbrow__coached" title="Coached: the coach suggested the lead">
              <span aria-hidden="true">C</span>
              <span className="summit-visually-hidden"> (coached)</span>
            </span>
          ) : null}
          {me ? <span className="summit-visually-hidden"> (you)</span> : null}
        </span>
        <PartyPips pips={pips} label={`${name}'s team`} />
        <span className="summit-lbrow__turns">{turns} turns</span>
        <span className="summit-lbrow__score">
          {score}
          <span className="summit-visually-hidden"> points</span>
        </span>
      </button>
      {props.details && expanded ? (
        <div className="summit-lbrow__details" id={id}>
          {props.details}
        </div>
      ) : null}
    </li>
  );
}

export interface ReplayScrubberProps {
  /** Number of recorded actions. */
  length: number;
  position: number;
  playing: boolean;
  speed: 1 | 2 | 4;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (position: number) => void;
  onSpeed: (speed: 1 | 2 | 4) => void;
}

export function ReplayScrubber(props: ReplayScrubberProps) {
  const { length, position, playing, speed } = props;
  return (
    <div className="summit-replay" role="group" aria-label="Replay controls">
      <button
        type="button"
        className="summit-button summit-button--quiet encore-focus-ring"
        onClick={playing ? props.onPause : props.onPlay}
      >
        {playing ? 'Pause' : 'Play'}
      </button>
      <input
        className="summit-replay__range encore-focus-ring"
        type="range"
        min={0}
        max={length}
        value={position}
        aria-label="Replay turn index"
        aria-valuetext={`Turn index ${position} of ${length}`}
        onChange={(event) => props.onSeek(Number(event.target.value))}
      />
      <button
        type="button"
        className="summit-button summit-button--quiet encore-focus-ring"
        aria-label={`Playback speed ${speed}x, independent of battle text speed`}
        onClick={() => props.onSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)}
      >
        {speed}x
      </button>
    </div>
  );
}
