import type { ScoreBreakdown } from '@encore/game-summit';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LiveChallengeCard } from '../delight-helpers.js';
import { PartyPips } from './party-pips.js';
import { ScoreBreakdownList } from './score-breakdown.js';
import { VerifiedBadge } from './verified-badge.js';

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
  /** Best Battle Score on this challenge before this result (local HoF). `null` = first win. */
  priorChallengeBest?: number | null;
  onShare?: () => void;
  /** Share or save the result card image. */
  onShareImage?: () => void;
  onReplay?: () => void;
  onPractice?: () => void;
  /** Practice: start a fresh practice battle. */
  onNewBattle?: () => void;
  /** Practice rematch on the same seed (SU40). */
  onRematch?: () => void;
  rematchNote?: string | null;
  /** Back to the Encore home page. */
  onHome?: () => void;
  /** Copy a challenge link with this score to beat (daily and archive). */
  onChallenge?: () => void;
  /** R04: editable beat score UI instead of one-shot copy. */
  challengeEditor?: {
    beat: number;
    preview: string;
    onBeatChange: (beat: number) => void;
    onCopy: () => void;
  } | null;
  /** R05: other live challenges after a win. */
  moreChallenges?: ReadonlyArray<LiveChallengeCard>;
  /** Share image options (R03) before export. */
  shareImageOptions?: ReactNode;
  /** S07: only show when verify signal is already true. */
  verified?: boolean | null;
  verifyStatus?: string | null;
  /** Copy a shareable replay link. */
  onShareReplay?: () => void;
  /** Open the battle report (MVP, damage, luck). */
  onReport?: () => void;
  /** Practice: undo the last turn (or the give-up) and keep playing. */
  onUndo?: () => void;
  /** Soft prompt after a first win when sound is off (B04). */
  soundPrompt?: boolean;
  onEnableSound?: () => void;
  onDismissSoundPrompt?: () => void;
  onClose: () => void;
}

const TITLES: Record<ResultOutcome, (trainer: string, forfeited: boolean) => string> = {
  won: (trainer) => `You beat ${trainer}!`,
  lost: (trainer, forfeited) => (forfeited ? 'You gave up' : `${trainer} won`),
  draw: () => 'A draw',
  void: () => 'Battle voided',
};

type ResultAction = { key: string; label: string; onClick: () => void; primary?: boolean };

function challengeBestCopy(
  score: number,
  prior: number | null | undefined,
  outcome: ResultOutcome,
): string | null {
  if (prior === undefined) return null;
  if (prior === null) {
    return outcome === 'won' ? 'First win on this challenge in your Hall of Fame.' : null;
  }
  if (outcome === 'won') {
    if (score > prior) {
      return `New best on this challenge: ${score} (+${score - prior} vs your previous ${prior}).`;
    }
    if (score === prior) {
      return `Tied your best on this challenge (${prior}).`;
    }
    return `Your best on this challenge is ${prior} (${prior - score} above this run).`;
  }
  return `Your best on this challenge is ${prior}.`;
}

function buildActions(
  props: ResultSheetProps,
  voided: boolean,
): {
  primary: ResultAction[];
  secondary: ResultAction[];
} {
  const primary: ResultAction[] = [];
  const secondary: ResultAction[] = [];
  const push = (action: ResultAction, bucket: 'primary' | 'secondary') => {
    (bucket === 'primary' ? primary : secondary).push(action);
  };

  if (voided) {
    if (props.onPractice) {
      push(
        {
          key: 'practice',
          label: "Practice today's six",
          onClick: props.onPractice,
          primary: true,
        },
        'primary',
      );
    }
    if (props.onReport) {
      push({ key: 'report', label: 'Report a problem', onClick: props.onReport }, 'primary');
    }
    if (props.onHome) {
      push({ key: 'home', label: 'Back to home', onClick: props.onHome }, 'secondary');
    }
    primary.push({ key: 'close', label: 'Close', onClick: props.onClose });
    return { primary, secondary };
  }

  if (!voided && props.onShare) {
    push({ key: 'copy', label: 'Copy result', onClick: props.onShare, primary: true }, 'primary');
  }
  if (!voided && props.onReplay) {
    push(
      { key: 'replay', label: 'View replay', onClick: props.onReplay, primary: true },
      'primary',
    );
  }
  if (props.onRematch) {
    push({ key: 'rematch', label: 'Rematch', onClick: props.onRematch, primary: true }, 'primary');
  }
  if (props.onNewBattle) {
    push(
      { key: 'new', label: 'New practice battle', onClick: props.onNewBattle, primary: true },
      'primary',
    );
  }
  if (props.onUndo) {
    push({ key: 'undo', label: 'Undo last turn', onClick: props.onUndo, primary: true }, 'primary');
  }

  if (!voided && props.onShareImage) {
    push({ key: 'image', label: 'Share image', onClick: props.onShareImage }, 'secondary');
  }
  if (props.onPractice) {
    push(
      { key: 'practice', label: "Practice today's six", onClick: props.onPractice },
      'secondary',
    );
  }
  if (!voided && props.onChallenge && !props.challengeEditor) {
    push(
      { key: 'challenge', label: 'Challenge a friend', onClick: props.onChallenge },
      'secondary',
    );
  }
  if (!voided && props.onShareReplay) {
    push(
      { key: 'replay-link', label: 'Copy replay link', onClick: props.onShareReplay },
      'secondary',
    );
  }
  if (!voided && props.onReport) {
    push({ key: 'report', label: 'Battle report', onClick: props.onReport }, 'secondary');
  }
  if (props.onHome) {
    push({ key: 'home', label: 'Back to home', onClick: props.onHome }, 'secondary');
  }

  primary.push({ key: 'close', label: 'Close', onClick: props.onClose });

  return { primary, secondary };
}

export function ResultSheet(props: ResultSheetProps) {
  const { open, outcome, forfeited, trainerName, score, streak, priorChallengeBest } = props;
  if (!open) return null;
  const voided = outcome === 'void';
  const hasHof = Boolean(props.hofSlot);
  const vsBest = score ? challengeBestCopy(score.score, priorChallengeBest, outcome) : null;
  const { primary, secondary } = buildActions(props, voided);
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
            {TITLES[outcome](trainerName, forfeited)}{' '}
            <VerifiedBadge verified={props.verified} status={props.verifyStatus} />
          </h2>
          {voided ? (
            <>
              <p className="encore-sheet__lede">
                This battle could not be restored on this device, so no result was recorded and your
                daily win streak is unchanged. Unlike giving up, a void does not count as a loss.
              </p>
              <ul className="summit-result__void-steps">
                <li>Practice today&apos;s six without affecting your official attempt.</li>
                <li>Report a problem if this keeps happening after a refresh.</li>
              </ul>
            </>
          ) : forfeited && props.practice ? (
            <p className="encore-sheet__lede">
              Giving up in practice is not recorded and does not change your official streak.
            </p>
          ) : forfeited ? (
            <p className="encore-sheet__lede">
              Giving up records a loss on this official attempt and resets your daily win streak to
              0. You cannot replay this battle.
            </p>
          ) : null}
        </div>
        {hasHof ? <div className="summit-result__hof-slot">{props.hofSlot}</div> : null}
        {props.soundPrompt ? (
          <div className="summit-result__sound-prompt" role="note">
            <p>Want battle sound effects on your next fight?</p>
            <div className="summit-result__sound-prompt-actions">
              <button
                type="button"
                className="summit-button encore-focus-ring"
                onClick={props.onEnableSound}
              >
                Turn on sounds
              </button>
              <button
                type="button"
                className="summit-button summit-button--quiet encore-focus-ring"
                onClick={props.onDismissSoundPrompt}
              >
                Not now
              </button>
            </div>
          </div>
        ) : null}
        {props.rematchNote ? (
          <p className="summit-result__vs-best" role="status">
            {props.rematchNote}
          </p>
        ) : null}
        <p className="summit-visually-hidden" role="status" aria-live="polite">
          {TITLES[outcome](trainerName, forfeited)}
        </p>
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
            {vsBest ? (
              <p className="summit-result__vs-best" role="status">
                {vsBest}
              </p>
            ) : null}
            {score ? (
              <details className="summit-result__breakdown">
                <summary className="encore-focus-ring">Score breakdown</summary>
                <ScoreBreakdownList breakdown={score.breakdown} />
              </details>
            ) : null}
            {props.rankSlot ? <div className="summit-result__rank">{props.rankSlot}</div> : null}
            {props.shareImageOptions ? (
              <div className="summit-share-options">{props.shareImageOptions}</div>
            ) : null}
            {props.challengeEditor ? (
              <div className="summit-share-challenge" role="group" aria-label="Challenge a friend">
                <p className="summit-share-challenge__label">Challenge a friend</p>
                <label className="summit-share-challenge__beat">
                  Beat score{' '}
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    className="encore-focus-ring"
                    value={props.challengeEditor.beat}
                    onChange={(e) => props.challengeEditor?.onBeatChange(Number(e.target.value))}
                  />
                </label>
                <p className="summit-share-challenge__preview">{props.challengeEditor.preview}</p>
                <button
                  type="button"
                  className="summit-button summit-button--quiet encore-focus-ring"
                  onClick={props.challengeEditor.onCopy}
                >
                  Copy challenge link
                </button>
              </div>
            ) : null}
            {outcome === 'won' && props.moreChallenges && props.moreChallenges.length > 0 ? (
              <div className="summit-delight-carousel" aria-label="Play another live challenge">
                <p className="summit-delight-carousel__title">Play another live challenge</p>
                <ul className="summit-delight-carousel__list">
                  {props.moreChallenges.map((c) => (
                    <li key={c.id}>
                      <Link
                        to={`/${c.id}`}
                        className="summit-delight-carousel__card encore-focus-ring"
                      >
                        <strong>{c.name}</strong>
                        <span>{c.blurb}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
        <div className="summit-result__actions">
          {primary.map((action) => (
            <button
              key={action.key}
              type="button"
              className={`summit-button encore-focus-ring${action.primary ? '' : ' summit-button--quiet'}`}
              onClick={action.onClick}
            >
              {action.label}
            </button>
          ))}
          {secondary.length ? (
            <details className="summit-result__more">
              <summary className="summit-button summit-button--quiet encore-focus-ring">
                More
              </summary>
              <div className="summit-result__more-actions">
                {secondary.map((action) => (
                  <button
                    key={action.key}
                    type="button"
                    className="summit-button summit-button--quiet encore-focus-ring"
                    onClick={action.onClick}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </div>
  );
}
