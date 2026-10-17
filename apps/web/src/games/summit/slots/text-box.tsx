import { useEffect, useRef, useState } from 'react';
import { shouldInstantText, typewriterCps } from '../delight-helpers.js';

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
  /** Battle text speed (Z01 typewriter pacing). */
  textSpeed?: 'normal' | 'fast' | 'turbo';
  /** Pref: show the full line at once even at 1x (Z01). */
  instantText?: boolean;
  /** Dense-turn one-liner above the box (B10). */
  denseLine?: string | null;
}

export function TextBox({
  text,
  announcement,
  assertive,
  pending,
  playing,
  onAdvance,
  textSpeed = 'normal',
  instantText = false,
  denseLine = null,
}: TextBoxProps) {
  const clickable = Boolean(onAdvance && (playing || pending > 0));
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const typingRef = useRef(false);
  const textRef = useRef(text);
  textRef.current = text;
  const instant = shouldInstantText({ instantText, textSpeed });
  const [shown, setShown] = useState(text);
  const [typing, setTyping] = useState(false);
  const stopHold = () => {
    if (holdTimer.current) {
      clearInterval(holdTimer.current);
      holdTimer.current = null;
    }
  };
  useEffect(() => stopHold, []);

  useEffect(() => {
    if (!text) {
      typingRef.current = false;
      setShown('');
      setTyping(false);
      return;
    }
    if (instant) {
      typingRef.current = false;
      setShown(text);
      setTyping(false);
      return;
    }
    const cps = typewriterCps(textSpeed);
    if (cps <= 0) {
      typingRef.current = false;
      setShown(text);
      setTyping(false);
      return;
    }
    typingRef.current = true;
    setShown('');
    setTyping(true);
    let i = 0;
    const stepMs = Math.max(12, Math.round(1000 / cps));
    const timer = setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(timer);
        typingRef.current = false;
        setTyping(false);
      }
    }, stepMs);
    return () => clearInterval(timer);
  }, [text, instant, textSpeed]);

  const advance = () => {
    if (!onAdvance) return;
    if (typingRef.current) {
      typingRef.current = false;
      setShown(textRef.current);
      setTyping(false);
      return;
    }
    onAdvance();
  };

  const startHold = () => {
    if (!clickable) return;
    stopHold();
    advance();
    holdTimer.current = setInterval(advance, HOLD_SKIP_MS);
  };

  return (
    <div className="summit-delight-textbox-wrap">
      {denseLine ? (
        <p className="summit-delight-dense" role="status">
          {denseLine}
        </p>
      ) : null}
      {/* Pointer users can click or hold the box; keyboard users have the
          Next button (and Enter anywhere in the battle). */}
      <div
        className={`summit-textbox${clickable ? ' summit-textbox--clickable' : ''}${typing ? ' summit-delight-textbox--typing' : ''}`}
        onPointerDown={clickable ? startHold : undefined}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
      >
        <p className="summit-textbox__text">{shown || ' '}</p>
        {clickable ? (
          <button
            type="button"
            className="summit-textbox__next encore-focus-ring"
            onClick={(event) => {
              event.stopPropagation();
              advance();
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
    </div>
  );
}
