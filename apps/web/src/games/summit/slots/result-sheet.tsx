import type { ScoreBreakdown } from '@encore/game-summit';
import type { ReactNode } from 'react';
import { PartyPips } from './party-pips.js';
import { ScoreBreakdownList } from './score-breakdown.js';

export type ResultOutcome = 'won' | 'lost' | 'draw' | 'void';

export interface ResultSheetProps {
  open: boolean;
  outcome: ResultOutcome;
  forfeited: boolean;
  trainerName: string;
  /** Your six and the trainer's six, standing or down. */
  playerPips: ReadonlyArray<'standing' | 'down' | 'unknown'>;
  trainerPips: ReadonlyArray<'standing' | 'down' | 'unknown'>;
  left: number;
  turns: number;
  score?: { score: number; breakdown: ScoreBreakdown } | null;
  streak?: { current: number; best: number } | null;
  /** Leaderboard rank and percentile (S9); empty until then. */
  rankSlot?: ReactNode;
  /** Hall of Fame ceremony (wins); sits beside the summary on desktop. */
  hofSlot?: ReactNode;
  practice?: boolean;
  onShare?: () => void;
  /** Share or save the result card image. */
  onShareImage?: () => void;
  onReplay?: () => void;
  onPractice?: () => void;
  /** Practice: start a fresh practice battle. */
  onNewBattle?: () => void;
  /** Back to the Encore home page. */
  onHome?: () => void;
  /** Copy a challenge link with this score to beat (daily and archive). */
  onChallenge?: () => void;
  /** Copy a shareable replay link. */
  onShareReplay?: () => void;
  /** Open the battle report (MVP, damage, luck). */
  onReport?: () => void;
  /** Practice: undo the last turn (or the give-up) and keep playing. */
  onUndo?: () => void;
  onClose: () => void;
}

const TITLES: Record<ResultOutcome, (trainer: string, forfeited: boolean) => string> = {
  won: (trainer) => `You beat ${trainer}!`,
  lost: (trainer, forfeited) => (forfeited ? 'You gave up' : `${trainer} won`),
  draw: () => 'A draw',
  void: () => 'Battle voided',
};

export function ResultSheet(props: ResultSheetProps) {
  const { open, outcome, forfeited, trainerName, score, streak } = props;
  if (!open) return null;
  const voided = outcome === 'void';
  const hasHof = Boolean(props.hofSlot);
  return (
    <div className="encore-sheet-backdrop summit-sheet-backdrop">
      <div
        className={`encore-sheet summit-result summit-result--${outcome}${outcome === 'won' ? ' encore-sheet--victory' : ''}${hasHof ? ' summit-result--hof' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="summit-result-title"
      >
        <div className="encore-sheet__header summit-result__header">
          <p className="encore-sheet__eyebrow">{props.practice ? 'Practice' : 'Summit'}</p>
          <h2 className="encore-sheet__title" id="summit-result-title">
            {TITLES[outcome](trainerName, forfeited)}
          </h2>
          {voided ? (
            <p className="encore-sheet__lede">
              This battle could not be restored on this device, so no result was recorded and your
              streak is unchanged.
            </p>
          ) : null}
        </div>
        {hasHof ? <div className="summit-result__hof-slot">{props.hofSlot}</div> : null}
        {voided ? null : (
          <div className="summit-result__body">
            <div className="summit-result__rows">
              <PartyPips pips={props.playerPips} label="Your team" />
              <PartyPips pips={props.trainerPips} label={`${trainerName}'s team`} />
            </div>
            <div className="encore-sheet__stats">
              <div className="encore-sheet__stat">
                <span className="encore-sheet__stat-label">Left</span>
                <span className="encore-sheet__stat-value">{props.left}</span>
              </div>
              <div className="encore-sheet__stat">
                <span className="encore-sheet__stat-label">Turns</span>
                <span className="encore-sheet__stat-value">{props.turns}</span>
              </div>
              {score ? (
                <div className="encore-sheet__stat">
                  <span className="encore-sheet__stat-label">Battle Score</span>
                  <span className="encore-sheet__stat-value">{score.score}</span>
                </div>
              ) : null}
              {streak ? (
                <div className="encore-sheet__stat">
                  <span className="encore-sheet__stat-label">Win streak</span>
                  <span className="encore-sheet__stat-value">
                    {streak.current}
                    <small> best {streak.best}</small>
                  </span>
                </div>
              ) : null}
            </div>
            {score ? (
              <details className="summit-result__breakdown">
                <summary className="encore-focus-ring">Score breakdown</summary>
                <ScoreBreakdownList breakdown={score.breakdown} />
              </details>
            ) : null}
            {props.rankSlot ? <div className="summit-result__rank">{props.rankSlot}</div> : null}
          </div>
        )}
        <div className="summit-result__actions">
          {props.onShare && !voided ? (
            <button
              type="button"
              className="summit-button encore-focus-ring"
              onClick={props.onShare}
            >
              Share
            </button>
          ) : null}
          {props.onShareImage && !voided ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onShareImage}
            >
              Share image
            </button>
          ) : null}
          {props.onReplay && !voided ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onReplay}
            >
              View replay
            </button>
          ) : null}
          {props.onPractice ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onPractice}
            >
              Practice today's six
            </button>
          ) : null}
          {props.onChallenge && !voided ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onChallenge}
            >
              Challenge a friend
            </button>
          ) : null}
          {props.onShareReplay && !voided ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onShareReplay}
            >
              Copy replay link
            </button>
          ) : null}
          {props.onReport && !voided ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onReport}
            >
              Battle report
            </button>
          ) : null}
          {props.onUndo ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onUndo}
            >
              Undo last turn
            </button>
          ) : null}
          {props.onNewBattle ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onNewBattle}
            >
              New practice battle
            </button>
          ) : null}
          {props.onHome ? (
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={props.onHome}
            >
              Back to home
            </button>
          ) : null}
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={props.onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
