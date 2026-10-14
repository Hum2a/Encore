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
  onAdvance?: () => void;
}

export function TextBox({ text, announcement, assertive, pending, onAdvance }: TextBoxProps) {
  return (
    <div className="summit-textbox">
      <p className="summit-textbox__text">{text || ' '}</p>
      {onAdvance && pending > 0 ? (
        <button
          type="button"
          className="summit-textbox__next encore-focus-ring"
          onClick={onAdvance}
          aria-label={`Next message (${pending} more)`}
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
