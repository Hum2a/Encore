import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyPaperTheme, PAPER_THEME_KEY, shouldAnimatePaperTheme } from './paper-theme.js';

describe('shouldAnimatePaperTheme', () => {
  it('skips when motion is reduced or the API is missing', () => {
    expect(shouldAnimatePaperTheme(true, true)).toBe(false);
    expect(shouldAnimatePaperTheme(false, false)).toBe(false);
    expect(shouldAnimatePaperTheme(true, false)).toBe(false);
  });

  it('animates when motion is allowed and the API exists', () => {
    expect(shouldAnimatePaperTheme(false, true)).toBe(true);
  });
});

describe('applyPaperTheme', () => {
  const store = new Map<string, string>();

  afterEach(() => {
    document.documentElement.classList.remove('encore-theme-dark');
    store.clear();
    vi.unstubAllGlobals();
  });

  function stubEnv(reduced: boolean) {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: reduced && query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
  }

  it('toggles immediately when animation is off', () => {
    stubEnv(false);
    const start = vi.fn();
    document.startViewTransition = start;

    applyPaperTheme(true, { animate: false });

    expect(start).not.toHaveBeenCalled();
    expect(document.documentElement.classList.contains('encore-theme-dark')).toBe(true);
    expect(store.get(PAPER_THEME_KEY)).toBe('1');
  });

  it('toggles immediately under reduced motion', () => {
    stubEnv(true);
    const start = vi.fn();
    document.startViewTransition = start;

    applyPaperTheme(true, { animate: true });

    expect(start).not.toHaveBeenCalled();
    expect(document.documentElement.classList.contains('encore-theme-dark')).toBe(true);
  });

  it('runs the class change inside the view transition', () => {
    stubEnv(false);
    const start = vi.fn((update: () => void) => {
      update();
      return {} as ViewTransition;
    });
    document.startViewTransition = start;
    const onApply = vi.fn();

    applyPaperTheme(false, { animate: true, onApply });

    expect(start).toHaveBeenCalledOnce();
    expect(onApply).toHaveBeenCalledOnce();
    expect(document.documentElement.classList.contains('encore-theme-dark')).toBe(false);
    expect(store.get(PAPER_THEME_KEY)).toBe('0');
  });
});
