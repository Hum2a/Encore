export interface TextBoxProps {
  /** The message on screen now. */
  text: string;
  /**
   * What screen readers should hear: the messages played since the last
   * announcement, joined, so fast text speeds never drop any.
   */
  announcement: string;
  /** Faints and the result are announced assertively. */
  assertive?: boolean;
  /** Messages still queued after this one. */
  pending: number;
  /** Messages are playing: a click or tap anywhere on the box moves on. */
  playing?: boolean;
  onAdvance?: () => void;
}

export function TextBox({
  text,
  announcement,
  assertive,
  pending,
  playing,
  onAdvance,
}: TextBoxProps) {
  const clickable = Boolean(onAdvance && (playing || pending > 0));
  return (
    // Pointer users can click anywhere on the box; keyboard users have the
    // Next button (and Enter anywhere in the battle).
    <div
      className={`summit-textbox${clickable ? ' summit-textbox--clickable' : ''}`}
      onClick={clickable ? onAdvance : undefined}
    >
      <p className="summit-textbox__text">{text || ' '}</p>
      {clickable ? (
        <button
          type="button"
          className="summit-textbox__next encore-focus-ring"
          onClick={(event) => {
            event.stopPropagation();
            onAdvance?.();
          }}
          aria-label={pending > 0 ? `Next message (${pending} more)` : 'Next'}
        >
          <span aria-hidden="true">{'▼'}</span>
        </button>
      ) : null}
      <div
        className="summit-visually-hidden"
        aria-live={assertive ? 'assertive' : 'polite'}
        aria-atomic="true"
      >
        {announcement}
      </div>
    </div>
  );
}
