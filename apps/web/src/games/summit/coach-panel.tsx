import type { CoachAdvice } from '@encore/game-summit';
import { COACH_COST_EXAMPLE } from './qol-wave.js';

export interface CoachPanelProps {
  /** Advice once the coach has been asked (null before). */
  advice: CoachAdvice | null;
  practice: boolean;
  disabled?: boolean;
  /** One-time cost reminder on official days (S04). */
  showCostTip?: boolean;
  onDismissCostTip?: () => void;
  onAsk: () => void;
  onLead: (slot: number) => void;
}

/**
 * Coach (S12): asking is journaled and costs 25 Battle Score (practice scores
 * are never recorded). Coached official results carry a mark on the board.
 */
export function CoachPanel({
  advice,
  practice,
  disabled,
  showCostTip,
  onDismissCostTip,
  onAsk,
  onLead,
}: CoachPanelProps) {
  if (!advice) {
    return (
      <details className="summit-coach summit-collapse" open>
        <summary className="encore-focus-ring">Coach</summary>
        <p className="summit-coach__lede">
          {practice
            ? 'Not sure who to lead with? The coach can suggest one.'
            : 'Not sure who to lead with? The coach can suggest one.'}
        </p>
        {!practice && showCostTip ? (
          <p className="summit-coach__tip" role="note">
            Official tip: asking the coach costs 25 Battle Score and marks your result as coached.{' '}
            {COACH_COST_EXAMPLE}{' '}
            <button
              type="button"
              className="summit-link-button encore-focus-ring"
              onClick={onDismissCostTip}
            >
              Don&apos;t show again
            </button>
          </p>
        ) : null}
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          disabled={disabled}
          onClick={onAsk}
        >
          {practice ? 'Ask the coach' : 'Ask the coach (-25 score)'}
        </button>
      </details>
    );
  }
  return (
    <details className="summit-coach summit-collapse" open>
      <summary className="encore-focus-ring">
        Coach{advice.against ? `: leads into ${advice.against}` : ''}
      </summary>
      <ol className="summit-coach__picks">
        {advice.picks.map((pick) => (
          <li key={pick.slot}>
            <div className="summit-coach__head">
              <strong>{pick.species}</strong>
              <button
                type="button"
                className="summit-button summit-button--quiet encore-focus-ring"
                disabled={disabled}
                onClick={() => onLead(pick.slot)}
              >
                Lead with {pick.species}
              </button>
            </div>
            <ul className="summit-coach__reasons">
              {pick.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </details>
  );
}
