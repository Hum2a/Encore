import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'encore:atlas-prefs';

export interface AtlasPrefs {
  readonly colourBlind: boolean;
}

const DEFAULTS: AtlasPrefs = { colourBlind: false };

function load(): AtlasPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<AtlasPrefs>;
    return { colourBlind: Boolean(parsed.colourBlind) };
  } catch {
    return DEFAULTS;
  }
}

function save(prefs: AtlasPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent('encore:atlas-prefs'));
  } catch {
    /* private mode */
  }
}

export function useAtlasPrefs(): {
  prefs: AtlasPrefs;
  updatePrefs: (patch: Partial<AtlasPrefs>) => void;
  resetPrefs: () => void;
} {
  const [prefs, setPrefs] = useState(load);
  useEffect(() => {
    const refresh = () => setPrefs(load());
    window.addEventListener('encore:atlas-prefs', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('encore:atlas-prefs', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const updatePrefs = useCallback((patch: Partial<AtlasPrefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      save(next);
      return next;
    });
  }, []);
  const resetPrefs = useCallback(() => {
    save(DEFAULTS);
    setPrefs(DEFAULTS);
  }, []);
  return { prefs, updatePrefs, resetPrefs };
}

/** Map proximity 0..1 to a fill colour (standard heat or colour-blind). */
export function heatFill(proximity01: number, colourBlind: boolean, correct = false): string {
  if (correct) return colourBlind ? '#0072b2' : '#1a7a4c';
  const p = Math.max(0, Math.min(1, proximity01));
  if (colourBlind) {
    // Blue (far) → yellow (near) for deuteranopia-friendly contrast.
    const r = Math.round(40 + p * 215);
    const g = Math.round(80 + p * 160);
    const b = Math.round(180 - p * 160);
    return `rgb(${r} ${g} ${b})`;
  }
  // Pale yellow → deep red.
  const r = Math.round(255);
  const g = Math.round(240 - p * 200);
  const b = Math.round(200 - p * 180);
  return `rgb(${r} ${g} ${b})`;
}
