import type { CoachAdvice } from '@encore/game-summit';

export interface CoachPanelProps {
  /** Advice once the coach has been asked (null before). */
  advice: CoachAdvice | null;
  practice: boolean;
  disabled?: boolean;
  onAsk: () => void;
  onLead: (slot: number) => void;
}

/**
 * Coach (S12): asking is journaled and costs 25 Battle Score (practice scores
 * are never recorded). Coached official results carry a mark on the board.
 */
export function CoachPanel({ advice, practice, disabled, onAsk, onLead }: CoachPanelProps) {
  if (!advice) {
    return (
      <section className="summit-coach" aria-labelledby="summit-coach-title">
        <h2 id="summit-coach-title" className="summit-section-title">
          Coach
        </h2>
        <p className="summit-coach__lede">
          {practice
            ? 'Not sure who to lead with? The coach can suggest one.'
            : 'Not sure who to lead with? The coach can suggest one. It costs 25 Battle Score and your result is marked as coached.'}
        </p>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          disabled={disabled}
          onClick={onAsk}
        >
          {practice ? 'Ask the coach' : 'Ask the coach (-25 score)'}
        </button>
      </section>
    );
  }
  return (
    <section className="summit-coach" aria-labelledby="summit-coach-title">
      <h2 id="summit-coach-title" className="summit-section-title">
        Coach{advice.against ? `: leads into ${advice.against}` : ''}
      </h2>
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
    </section>
  );
}
