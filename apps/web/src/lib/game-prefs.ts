import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { z } from 'zod';
import { track } from './analytics.js';

export const ZIP_PREFS_EVENT = 'encore:zip-prefs';

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const zipPathStyleSchema = z.enum(['solid', 'dashed', 'glow']);
export const zipToneSchema = z.enum(['soft', 'bright', 'arcade']);
export const zipPresetSchema = z.enum([
  'default',
  'highContrast',
  'soft',
  'neon',
  'custom',
]);

export const zipPrefsSchema = z.object({
  preset: zipPresetSchema,
  pathColor: hexColor,
  visitedFill: hexColor,
  headRing: hexColor,
  waypointFill: hexColor,
  wallColor: hexColor,
  panelBg: hexColor,
  boardBg: hexColor,
  pathWidth: z.number().int().min(4).max(12),
  pathStyle: zipPathStyleSchema,
  celebration: z.boolean(),
  confetti: z.boolean(),
  pathPulse: z.boolean(),
  illegalShake: z.boolean(),
  haptics: z.boolean(),
  soundsEnabled: z.boolean(),
  volume: z.number().min(0).max(1),
  tone: zipToneSchema,
  assistive: z.boolean(),
  coachHints: z.boolean(),
});

export type ZipPrefs = z.infer<typeof zipPrefsSchema>;
export type ZipPathStyle = z.infer<typeof zipPathStyleSchema>;
export type ZipTone = z.infer<typeof zipToneSchema>;
export type ZipPresetId = Exclude<z.infer<typeof zipPresetSchema>, 'custom'>;

export const ZIP_PREFS_DEFAULTS: ZipPrefs = {
  preset: 'default',
  pathColor: '#0f1219',
  visitedFill: '#e8eef8',
  headRing: '#f59e0b',
  waypointFill: '#0f1219',
  wallColor: '#0f1219',
  panelBg: '#ffffff',
  boardBg: '#ffffff',
  pathWidth: 6,
  pathStyle: 'solid',
  celebration: true,
  confetti: true,
  pathPulse: true,
  illegalShake: true,
  haptics: true,
  soundsEnabled: false,
  volume: 0.45,
  tone: 'soft',
  assistive: false,
  coachHints: true,
};

/** Named presets (partial overrides merged onto defaults). */
export const ZIP_PRESETS: Record<ZipPresetId, Partial<ZipPrefs>> = {
  default: { ...ZIP_PREFS_DEFAULTS, preset: 'default' },
  highContrast: {
    preset: 'highContrast',
    pathColor: '#000000',
    visitedFill: '#ffff00',
    headRing: '#000000',
    waypointFill: '#000000',
    wallColor: '#000000',
    panelBg: '#ffffff',
    boardBg: '#ffffff',
    pathWidth: 8,
    pathStyle: 'solid',
  },
  soft: {
    preset: 'soft',
    pathColor: '#5c6578',
    visitedFill: '#eef2f8',
    headRing: '#94a3b8',
    waypointFill: '#5c6578',
    wallColor: '#94a3b8',
    panelBg: '#f8fafc',
    boardBg: '#f8fafc',
    pathWidth: 5,
    pathStyle: 'solid',
    confetti: false,
    pathPulse: false,
    tone: 'soft',
  },
  neon: {
    preset: 'neon',
    pathColor: '#22d3ee',
    visitedFill: '#0f172a',
    headRing: '#f472b6',
    waypointFill: '#a78bfa',
    wallColor: '#22d3ee',
    panelBg: '#0b1220',
    boardBg: '#111827',
    pathWidth: 7,
    pathStyle: 'glow',
    tone: 'arcade',
    soundsEnabled: true,
  },
};

function storageKey(gameId: string): string {
  return `encore:${gameId}:prefs`;
}

export function prefsForPreset(preset: ZipPresetId): ZipPrefs {
  return zipPrefsSchema.parse({
    ...ZIP_PREFS_DEFAULTS,
    ...ZIP_PRESETS[preset],
    preset,
  });
}

export function parseZipPrefs(raw: unknown): ZipPrefs {
  if (!raw || typeof raw !== 'object') return { ...ZIP_PREFS_DEFAULTS };
  const merged = { ...ZIP_PREFS_DEFAULTS, ...(raw as Record<string, unknown>) };
  const parsed = zipPrefsSchema.safeParse(merged);
  return parsed.success ? parsed.data : { ...ZIP_PREFS_DEFAULTS };
}

export function loadGamePrefs(gameId: string): ZipPrefs {
  if (gameId !== 'zip') return { ...ZIP_PREFS_DEFAULTS };
  try {
    const raw = localStorage.getItem(storageKey(gameId));
    if (!raw) return { ...ZIP_PREFS_DEFAULTS };
    return parseZipPrefs(JSON.parse(raw) as unknown);
  } catch {
    return { ...ZIP_PREFS_DEFAULTS };
  }
}

export function saveGamePrefs(gameId: string, prefs: ZipPrefs): void {
  if (gameId !== 'zip') return;
  try {
    localStorage.setItem(storageKey(gameId), JSON.stringify(prefs));
  } catch {
    // ignore quota / private mode
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ZIP_PREFS_EVENT, { detail: { gameId, prefs } }));
  }
}

export function patchZipPrefs(
  current: ZipPrefs,
  patch: Partial<ZipPrefs>,
  options?: { keepPreset?: boolean },
): ZipPrefs {
  const next = { ...current, ...patch };
  if (!options?.keepPreset && patch.preset === undefined) {
    next.preset = 'custom';
  }
  return zipPrefsSchema.parse(next);
}

/** CSS custom properties + data attrs for the Zip shell. */
export function zipShellCssVars(prefs: ZipPrefs): CSSProperties {
  return {
    ['--zip-path' as string]: prefs.pathColor,
    ['--zip-visited' as string]: prefs.visitedFill,
    ['--zip-head-ring' as string]: prefs.headRing,
    ['--zip-waypoint' as string]: prefs.waypointFill,
    ['--zip-wall' as string]: prefs.wallColor,
    ['--zip-panel-bg' as string]: prefs.panelBg,
    ['--zip-board-bg' as string]: prefs.boardBg,
    ['--zip-path-width' as string]: `${prefs.pathWidth}px`,
    ['--encore-cell-trace' as string]: prefs.pathColor,
    ['--encore-cell-trace-dash' as string]: prefs.pathStyle === 'dashed' ? '8 6' : '0',
    ['--encore-cell-trace-glow' as string]: prefs.pathStyle === 'glow' ? '10' : '0',
  };
}

export function zipShellDataAttrs(prefs: ZipPrefs): Record<string, string> {
  return {
    'data-zip-celebrate': prefs.celebration ? 'on' : 'off',
    'data-zip-confetti': prefs.confetti ? 'on' : 'off',
    'data-zip-path-pulse': prefs.pathPulse ? 'on' : 'off',
    'data-zip-shake': prefs.illegalShake ? 'on' : 'off',
    'data-zip-path-style': prefs.pathStyle,
  };
}

export function useGamePrefs(gameId: string): {
  prefs: ZipPrefs;
  setPrefs: (next: ZipPrefs) => void;
  updatePrefs: (patch: Partial<ZipPrefs>, options?: { keepPreset?: boolean }) => void;
  applyPreset: (preset: ZipPresetId) => void;
  resetPrefs: () => void;
} {
  const [prefs, setPrefsState] = useState(() => loadGamePrefs(gameId));

  useEffect(() => {
    setPrefsState(loadGamePrefs(gameId));
    const refresh = (e: Event) => {
      const detail = (e as CustomEvent<{ gameId: string }>).detail;
      if (detail?.gameId && detail.gameId !== gameId) return;
      setPrefsState(loadGamePrefs(gameId));
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey(gameId)) setPrefsState(loadGamePrefs(gameId));
    };
    window.addEventListener(ZIP_PREFS_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(ZIP_PREFS_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [gameId]);

  const setPrefs = useCallback(
    (next: ZipPrefs) => {
      const parsed = zipPrefsSchema.parse(next);
      saveGamePrefs(gameId, parsed);
      setPrefsState(parsed);
      track('settings.change', { gameId, key: 'bulk', value: parsed.preset });
    },
    [gameId],
  );

  const updatePrefs = useCallback(
    (patch: Partial<ZipPrefs>, options?: { keepPreset?: boolean }) => {
      setPrefsState((current) => {
        const next = patchZipPrefs(current, patch, options);
        saveGamePrefs(gameId, next);
        const keys = Object.keys(patch);
        for (const key of keys) {
          track('settings.change', {
            gameId,
            key,
            value: next[key as keyof ZipPrefs],
          });
        }
        return next;
      });
    },
    [gameId],
  );

  const applyPreset = useCallback(
    (preset: ZipPresetId) => {
      const next = prefsForPreset(preset);
      saveGamePrefs(gameId, next);
      setPrefsState(next);
      track('settings.change', { gameId, key: 'preset', value: preset });
    },
    [gameId],
  );

  const resetPrefs = useCallback(() => {
    applyPreset('default');
  }, [applyPreset]);

  return { prefs, setPrefs, updatePrefs, applyPreset, resetPrefs };
}
