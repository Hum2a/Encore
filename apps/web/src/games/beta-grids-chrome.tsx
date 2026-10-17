import { useEffect, useId, useRef } from 'react';

export function BetaRulesCard({
  title,
  steps,
  onDismiss,
}: {
  title: string;
  steps: readonly string[];
  onDismiss: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  return (
    <div
      className="encore-sheet-backdrop beta-rules-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div className="encore-sheet beta-rules-card">
        <header className="encore-sheet__header">
          <p className="encore-sheet__eyebrow">How to play</p>
          <h2 id={titleId} className="encore-sheet__title">
            {title}
          </h2>
        </header>
        <ol className="beta-rules-card__steps">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="encore-sheet__actions">
          <button
            ref={closeRef}
            type="button"
            className="encore-sheet__btn encore-sheet__btn--primary encore-focus-ring"
            onClick={onDismiss}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

export function BetaGridChrome({
  buttonClass,
  canUndo,
  solved,
  onUndo,
  onReset,
  onHelp,
}: {
  buttonClass: string;
  canUndo: boolean;
  solved: boolean;
  onUndo: () => void;
  onReset: () => void;
  onHelp: () => void;
}) {
  return (
    <div className="beta-grid-chrome" role="toolbar" aria-label="Undo, reset, and help">
      <button type="button" className={buttonClass} onClick={onUndo} disabled={solved || !canUndo}>
        Undo
      </button>
      <button type="button" className={buttonClass} onClick={onReset} disabled={solved}>
        Reset
      </button>
      <button type="button" className={buttonClass} onClick={onHelp}>
        Help
      </button>
    </div>
  );
}
