import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { dismissGlyphDuoTutorial } from '../lib/game-prefs.js';

type GlyphDuoTutorialProps = {
  open: boolean;
  onDismiss: () => void;
};

/**
 * U07: one dismissible teach moment for Glyph Duo - one guess marks both boards.
 * Persists via `encore:glyph-duo-tutorial`; never blocks play after dismiss.
 */
export function GlyphDuoTutorial({ open, onDismiss }: GlyphDuoTutorialProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismissGlyphDuoTutorial();
        onDismiss();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [onDismiss, open]);

  if (!open || typeof document === 'undefined') return null;

  const dismiss = () => {
    dismissGlyphDuoTutorial();
    onDismiss();
  };

  return createPortal(
    <div
      className="encore-sheet-backdrop glyph-duo-tutorial-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="encore-sheet glyph-duo-tutorial">
        <header className="encore-sheet__header">
          <p className="encore-sheet__eyebrow">Glyph Duo</p>
          <h2 id={titleId} className="encore-sheet__title">
            One guess, both boards
          </h2>
          <p className="encore-sheet__lede">
            Enter a five-letter word and it is marked on both grids at once. A solved board locks;
            keep guessing for the other.
          </p>
        </header>
        <div className="encore-sheet__actions">
          <button
            ref={closeRef}
            type="button"
            className="encore-sheet__btn encore-sheet__btn--primary encore-focus-ring"
            onClick={dismiss}
          >
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
