import { useEffect, useRef } from 'react';

/** Milliseconds between advances while the text box is held (does not change text speed pref). */
export const HOLD_SKIP_MS = 120;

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
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopHold = () => {
    if (holdTimer.current) {
      clearInterval(holdTimer.current);
      holdTimer.current = null;
    }
  };
  useEffect(() => stopHold, []);
  const startHold = () => {
    if (!clickable || !onAdvance) return;
    stopHold();
    onAdvance();
    holdTimer.current = setInterval(onAdvance, HOLD_SKIP_MS);
  };
  return (
    // Pointer users can click or hold the box; keyboard users have the
    // Next button (and Enter anywhere in the battle).
    <div
      className={`summit-textbox${clickable ? ' summit-textbox--clickable' : ''}`}
      onPointerDown={clickable ? startHold : undefined}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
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
