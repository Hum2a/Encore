/** Persisted light/dark paper choice. `1` is dark paper. */
export const PAPER_THEME_KEY = 'encore:theme-dark';

const DARK_CLASS = 'encore-theme-dark';

/** Animated sheet swap only when motion is allowed and the View Transitions API exists. */
export function shouldAnimatePaperTheme(
  reducedMotion: boolean,
  hasViewTransition: boolean,
): boolean {
  return !reducedMotion && hasViewTransition;
}

export function readPaperThemeDark(): boolean {
  try {
    return localStorage.getItem(PAPER_THEME_KEY) === '1';
  } catch {
    return false;
  }
}

function persistPaperTheme(next: boolean): void {
  try {
    localStorage.setItem(PAPER_THEME_KEY, next ? '1' : '0');
  } catch {
    /* private mode */
  }
}

function commitPaperTheme(next: boolean, onApply?: () => void): void {
  persistPaperTheme(next);
  document.documentElement.classList.toggle(DARK_CLASS, next);
  onApply?.();
}

/**
 * Apply the paper theme. `animate` plays a full-page sheet swap; boot restore
 * passes `animate: false` so the first paint stays instant.
 */
export function applyPaperTheme(
  next: boolean,
  options: { animate: boolean; onApply?: () => void },
): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = document.startViewTransition?.bind(document);
  const hasViewTransition = typeof start === 'function';

  if (!options.animate || !shouldAnimatePaperTheme(reduced, hasViewTransition)) {
    commitPaperTheme(next, options.onApply);
    return;
  }

  start(() => {
    commitPaperTheme(next, options.onApply);
  });
}
