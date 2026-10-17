import { describe, expect, it, beforeEach, vi } from 'vitest';
import { SUMMIT_PREFS_DEFAULTS } from '../../lib/game-prefs.js';
import {
  FOE_PREVIEW_SEEN_PREFIX,
  initialFoePreviewOpen,
  markFoePreviewSeen,
} from './pre-battle-foe-preview.js';

const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
});

beforeEach(() => memory.clear());

describe('initialFoePreviewOpen', () => {
  it('uses collapseOpen.foePreview when set', () => {
    expect(
      initialFoePreviewOpen('summit', {
        ...SUMMIT_PREFS_DEFAULTS,
        collapseOpen: { foePreview: false },
      }),
    ).toBe(false);
  });

  it('opens on first play until the once-key is stored', () => {
    expect(initialFoePreviewOpen('summit-nemona', SUMMIT_PREFS_DEFAULTS)).toBe(true);
    markFoePreviewSeen('summit-nemona');
    expect(initialFoePreviewOpen('summit-nemona', SUMMIT_PREFS_DEFAULTS)).toBe(false);
    expect(memory.get(`${FOE_PREVIEW_SEEN_PREFIX}summit-nemona`)).toBe('1');
  });
});
