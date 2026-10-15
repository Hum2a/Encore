import { collapseOpenPref, type SummitPrefs } from '../../lib/game-prefs.js';

export const FOE_PREVIEW_SEEN_PREFIX = 'encore:summit:foe-preview-seen:';

/** Initial open state: saved pref wins; else open until the once-key is set (P06). */
export function initialFoePreviewOpen(gameId: string, prefs: SummitPrefs): boolean {
  const saved = collapseOpenPref(prefs, 'foePreview');
  if (saved !== undefined) return saved;
  try {
    return localStorage.getItem(`${FOE_PREVIEW_SEEN_PREFIX}${gameId}`) !== '1';
  } catch {
    return true;
  }
}

export function markFoePreviewSeen(gameId: string): void {
  try {
    localStorage.setItem(`${FOE_PREVIEW_SEEN_PREFIX}${gameId}`, '1');
  } catch {
    // ignore quota / private mode
  }
}
