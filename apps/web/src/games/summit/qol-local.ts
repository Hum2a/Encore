import type { SummitPuzzle } from '@encore/game-summit';
import { useCallback, useEffect, useState } from 'react';
import { deviceHintLabel } from './qol-wave.js';

const QOL_KEY = 'encore:summit:qol-prefs';
const PIN_KEY = 'encore:summit:play-first';
const LOSS_KEY = 'encore:summit:last-loss';
const DEVICE_KEY = 'encore:summit:lock-device';
const REMATCH_KEY = 'encore:summit:rematch-puzzle';

export type BattleDensity = 'comfortable' | 'compact';

export interface SummitQolPrefs {
  hpNumericPercent: boolean;
  battleDensity: BattleDensity;
}

export const QOL_PREFS_DEFAULTS: SummitQolPrefs = {
  hpNumericPercent: false,
  battleDensity: 'comfortable',
};

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function loadQolPrefs(): SummitQolPrefs {
  const raw = readJson(QOL_KEY);
  const row = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    hpNumericPercent: row.hpNumericPercent === true,
    battleDensity: row.battleDensity === 'compact' ? 'compact' : 'comfortable',
  };
}

export function saveQolPrefs(prefs: SummitQolPrefs): void {
  try {
    localStorage.setItem(QOL_KEY, JSON.stringify(prefs));
  } catch {
    // private mode
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('encore:summit-qol-prefs'));
  }
}

export function useSummitQolPrefs(): {
  prefs: SummitQolPrefs;
  update: (patch: Partial<SummitQolPrefs>) => void;
} {
  const [prefs, setPrefs] = useState(loadQolPrefs);
  useEffect(() => {
    const refresh = () => setPrefs(loadQolPrefs());
    window.addEventListener('encore:summit-qol-prefs', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('encore:summit-qol-prefs', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const update = useCallback((patch: Partial<SummitQolPrefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      saveQolPrefs(next);
      return next;
    });
  }, []);
  return { prefs, update };
}

export function loadPinnedChallenge(): string | null {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    return raw && raw.length > 0 && raw.length < 80 ? raw : null;
  } catch {
    return null;
  }
}

export function savePinnedChallenge(id: string | null): void {
  try {
    if (!id) localStorage.removeItem(PIN_KEY);
    else localStorage.setItem(PIN_KEY, id);
  } catch {
    // ignore
  }
}

export interface LastLossRecord {
  puzzle: SummitPuzzle;
  trainerName: string;
  foeSetIds: string[];
}

export function rememberLastLoss(record: LastLossRecord): void {
  try {
    localStorage.setItem(LOSS_KEY, JSON.stringify(record));
  } catch {
    // ignore
  }
}

export function loadLastLoss(): LastLossRecord | null {
  const raw = readJson(LOSS_KEY);
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Partial<LastLossRecord>;
  if (!row.puzzle || typeof row.puzzle !== 'object') return null;
  if (!Array.isArray(row.foeSetIds) || row.foeSetIds.length === 0) return null;
  return {
    puzzle: row.puzzle,
    trainerName: typeof row.trainerName === 'string' ? row.trainerName : 'the trainer',
    foeSetIds: row.foeSetIds.filter((id) => typeof id === 'string'),
  };
}

export function storeLockDeviceHint(
  ua = typeof navigator !== 'undefined' ? navigator.userAgent : '',
): string {
  const hint = deviceHintLabel(ua);
  try {
    localStorage.setItem(DEVICE_KEY, hint);
  } catch {
    // ignore
  }
  return hint;
}

export function rememberRematchPuzzle(puzzle: SummitPuzzle): void {
  try {
    localStorage.setItem(REMATCH_KEY, JSON.stringify(puzzle));
  } catch {
    // ignore
  }
}

export function loadRematchPuzzle(): SummitPuzzle | null {
  const raw = readJson(REMATCH_KEY);
  if (!raw || typeof raw !== 'object') return null;
  const puzzle = raw as Partial<SummitPuzzle>;
  if (!Array.isArray(puzzle.teamSetIds) || typeof puzzle.battleSeed === 'undefined') return null;
  return puzzle as SummitPuzzle;
}

export function loadLockDeviceHint(): string | null {
  try {
    const raw = localStorage.getItem(DEVICE_KEY);
    return raw && raw.length > 0 && raw.length < 40 ? raw : null;
  } catch {
    return null;
  }
}
