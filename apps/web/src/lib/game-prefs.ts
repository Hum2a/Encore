import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { z } from 'zod';
import { isGlyphGameId } from '@encore/game-glyph';
import { track } from './analytics.js';

export const ZIP_PREFS_EVENT = 'encore:game-prefs';
export const GAME_PREFS_EVENT = ZIP_PREFS_EVENT;

const PREFS_GAMES = new Set(['stitch', 'weave', 'quilt', 'stack', 'parlance']);

function supportsGamePrefs(gameId: string): boolean {
  return PREFS_GAMES.has(gameId) || isGlyphGameId(gameId);
}

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const stitchPathStyleSchema = z.enum(['solid', 'dashed', 'glow']);
export const zipToneSchema = z.enum(['soft', 'bright', 'arcade']);
export const zipPresetSchema = z.enum(['default', 'highContrast', 'soft', 'neon', 'custom']);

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
  pathStyle: stitchPathStyleSchema,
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
  hardMode: z.boolean(),
  correctFill: hexColor,
  presentFill: hexColor,
  absentFill: hexColor,
});

export type ZipPrefs = z.infer<typeof zipPrefsSchema>;
export type StitchPathStyle = z.infer<typeof stitchPathStyleSchema>;
export type ZipTone = z.infer<typeof zipToneSchema>;
export type ZipPresetId = Exclude<z.infer<typeof zipPresetSchema>, 'custom'>;

/**
 * ST14 path thickness. Stored as the existing `pathWidth` (4-12).
 * small / medium / large are the named steps; other widths stay valid.
 */
export const STITCH_PATH_THICKNESS = {
  small: 4,
  medium: 6,
  large: 10,
} as const;
export type StitchPathThickness = keyof typeof STITCH_PATH_THICKNESS;

export function stitchPathThicknessForWidth(pathWidth: number): StitchPathThickness {
  if (pathWidth <= 5) return 'small';
  if (pathWidth >= 9) return 'large';
  return 'medium';
}

export function stitchPathWidthForThickness(thickness: StitchPathThickness): number {
  return STITCH_PATH_THICKNESS[thickness];
}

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
  hardMode: false,
  correctFill: '#047857',
  presentFill: '#c2410c',
  absentFill: '#3d4454',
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
    assistive: true,
    correctFill: '#064e3b',
    presentFill: '#7c2d12',
    absentFill: '#111827',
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
    correctFill: '#0f766e',
    presentFill: '#9a3412',
    absentFill: '#64748b',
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
    correctFill: '#34d399',
    presentFill: '#fb923c',
    absentFill: '#1e293b',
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

export type WeavePrefs = ZipPrefs;
export const WEAVE_PREFS_DEFAULTS = ZIP_PREFS_DEFAULTS;
export type QuiltPrefs = ZipPrefs;
export const QUILT_PREFS_DEFAULTS = ZIP_PREFS_DEFAULTS;

export function loadGamePrefs(gameId: string): ZipPrefs {
  if (!supportsGamePrefs(gameId)) return { ...ZIP_PREFS_DEFAULTS };
  try {
    const raw = localStorage.getItem(storageKey(gameId));
    if (!raw) return { ...ZIP_PREFS_DEFAULTS };
    return parseZipPrefs(JSON.parse(raw) as unknown);
  } catch {
    return { ...ZIP_PREFS_DEFAULTS };
  }
}

export function saveGamePrefs(gameId: string, prefs: ZipPrefs): void {
  if (!supportsGamePrefs(gameId)) return;
  try {
    localStorage.setItem(storageKey(gameId), JSON.stringify(prefs));
  } catch {
    // ignore quota / private mode
  }
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(GAME_PREFS_EVENT, { detail: { gameId, prefs } }));
    }
  } catch {
    // jsdom / private mode can lack CustomEvent
  }
}

export function mergeStitchPrefs(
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

/** CSS custom properties + data attrs for the Stitch shell. */
export function stitchShellCssVars(prefs: ZipPrefs): CSSProperties {
  return {
    ['--stitch-path' as string]: prefs.pathColor,
    ['--stitch-visited' as string]: prefs.visitedFill,
    ['--stitch-head-ring' as string]: prefs.headRing,
    ['--stitch-waypoint' as string]: prefs.waypointFill,
    ['--stitch-wall' as string]: prefs.wallColor,
    ['--stitch-panel-bg' as string]: prefs.panelBg,
    ['--stitch-board-bg' as string]: prefs.boardBg,
    ['--stitch-path-width' as string]: `${prefs.pathWidth}px`,
    ['--encore-cell-trace' as string]: prefs.pathColor,
    ['--encore-cell-trace-dash' as string]: prefs.pathStyle === 'dashed' ? '8 6' : '0',
    ['--encore-cell-trace-glow' as string]: prefs.pathStyle === 'glow' ? '10' : '0',
  };
}

export function stitchShellDataAttrs(prefs: ZipPrefs): Record<string, string> {
  return {
    'data-stitch-celebrate': prefs.celebration ? 'on' : 'off',
    'data-stitch-confetti': prefs.confetti ? 'on' : 'off',
    'data-stitch-path-pulse': prefs.pathPulse ? 'on' : 'off',
    'data-stitch-shake': prefs.illegalShake ? 'on' : 'off',
    'data-stitch-path-style': prefs.pathStyle,
  };
}

/** CSS custom properties for the Weave shell (path / letters / word bank). */
export function weaveShellCssVars(prefs: ZipPrefs): CSSProperties {
  return {
    ['--weave-path' as string]: prefs.pathColor,
    ['--weave-visited' as string]: prefs.visitedFill,
    ['--weave-head-ring' as string]: prefs.headRing,
    ['--weave-word-bank' as string]: prefs.waypointFill,
    ['--weave-wall' as string]: prefs.wallColor,
    ['--weave-panel-bg' as string]: prefs.panelBg,
    ['--weave-board-bg' as string]: prefs.boardBg,
    ['--weave-path-width' as string]: `${prefs.pathWidth}px`,
    ['--encore-cell-trace' as string]: prefs.pathColor,
    ['--encore-cell-trace-dash' as string]: prefs.pathStyle === 'dashed' ? '8 6' : '0',
    ['--encore-cell-trace-glow' as string]: prefs.pathStyle === 'glow' ? '10' : '0',
  };
}

export function weaveShellDataAttrs(prefs: ZipPrefs): Record<string, string> {
  return {
    'data-weave-celebrate': prefs.celebration ? 'on' : 'off',
    'data-weave-confetti': prefs.confetti ? 'on' : 'off',
    'data-weave-path-pulse': prefs.pathPulse ? 'on' : 'off',
    'data-weave-shake': prefs.illegalShake ? 'on' : 'off',
    'data-weave-path-style': prefs.pathStyle,
  };
}

/** CSS vars for Quilt; reuses Stitch shell chrome tokens. */
export function quiltShellCssVars(prefs: ZipPrefs): CSSProperties {
  return {
    ...stitchShellCssVars(prefs),
    ['--quilt-panel-bg' as string]: prefs.panelBg,
    ['--quilt-board-bg' as string]: prefs.boardBg,
    ['--quilt-seed' as string]: prefs.waypointFill,
    ['--quilt-accent' as string]: prefs.pathColor,
  };
}

export function quiltShellDataAttrs(prefs: ZipPrefs): Record<string, string> {
  return {
    'data-quilt-celebrate': prefs.celebration ? 'on' : 'off',
    'data-quilt-confetti': prefs.confetti ? 'on' : 'off',
    'data-quilt-shake': prefs.illegalShake ? 'on' : 'off',
    ...stitchShellDataAttrs(prefs),
  };
}

/** CSS vars for Glyph tile marks; reuses Stitch panel/board tokens. */
export function glyphShellCssVars(prefs: ZipPrefs): CSSProperties {
  return {
    ...stitchShellCssVars(prefs),
    ['--glyph-correct' as string]: prefs.correctFill,
    ['--glyph-present' as string]: prefs.presentFill,
    ['--glyph-absent' as string]: prefs.absentFill,
    ['--encore-glyph-present' as string]: prefs.presentFill,
  };
}

export function glyphShellDataAttrs(prefs: ZipPrefs): Record<string, string> {
  return {
    'data-glyph-celebrate': prefs.celebration ? 'on' : 'off',
    'data-glyph-flip': prefs.pathPulse ? 'on' : 'off',
    'data-glyph-shake': prefs.illegalShake ? 'on' : 'off',
    ...stitchShellDataAttrs(prefs),
  };
}

/** U07: first-run Glyph Duo teach moment (dismissed once). */
export const GLYPH_DUO_TUTORIAL_KEY = 'encore:glyph-duo-tutorial';

export function isGlyphDuoTutorialDismissed(): boolean {
  try {
    return localStorage.getItem(GLYPH_DUO_TUTORIAL_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissGlyphDuoTutorial(): void {
  try {
    localStorage.setItem(GLYPH_DUO_TUTORIAL_KEY, '1');
  } catch {
    // ignore quota / private mode
  }
}

/** Whether the Duo first-run tip should open for this board state. */
export function shouldShowGlyphDuoTutorial(opts: {
  gameId?: string | undefined;
  boardCount: number;
  dismissed: boolean;
  status: string;
  guessCount: number;
}): boolean {
  const isDuo = opts.gameId === 'glyph-duo' || (opts.gameId == null && opts.boardCount === 2);
  return isDuo && !opts.dismissed && opts.status === 'playing' && opts.guessCount === 0;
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
        const next = mergeStitchPrefs(current, patch, options);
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

// ---------------------------------------------------------------------------
// Summit (battle family): its own prefs, not the grid-game ZipPrefs.

export const SUMMIT_PREFS_KEY = 'encore:summit-prefs';
export const SUMMIT_PREFS_EVENT = 'encore:summit-prefs';

/** Named collapsible panels whose open/closed state is remembered (B06). */
export const SUMMIT_COLLAPSE_IDS = [
  'battleLog',
  'coach',
  'foePreview',
  'moveDetails',
  'speedCheck',
  'statChanges',
  'teamRemaining',
] as const;
export type SummitCollapseId = (typeof SUMMIT_COLLAPSE_IDS)[number];

const collapseOpenSchema = z
  .record(z.string(), z.boolean())
  .default({})
  .transform((raw) => {
    const out: Partial<Record<SummitCollapseId, boolean>> = {};
    for (const id of SUMMIT_COLLAPSE_IDS) {
      if (typeof raw[id] === 'boolean') out[id] = raw[id];
    }
    return out;
  });

const volumeSchema = z.number().min(0).max(1).default(0.7);

export const summitPrefsSchema = z.object({
  /** How long each battle message stays before auto-advancing. */
  textSpeed: z.enum(['normal', 'fast', 'turbo']).default('normal'),
  autoAdvance: z.boolean().default(true),
  /** Show the full message line at once (no typewriter), even at 1x (Z01). */
  instantText: z.boolean().default(false),
  /** HP bar and sprite animations (always off under prefers-reduced-motion). */
  animations: z.boolean().default(true),
  /** Expected damage range % on the move info panel. */
  damageRanges: z.boolean().default(true),
  sound: z.boolean().default(false),
  haptics: z.boolean().default(true),
  /** Bundled battle music. Off until the player opts in. */
  music: z.boolean().default(false),
  /** Battle music slider. Playback is scaled down so the loop stays quiet. */
  musicVolume: volumeSchema,
  /** Battle SFX volume when sound is on (S02). */
  sfxVolume: volumeSchema,
  /** True after the post-win "enable sound?" tip is dismissed (B04). */
  soundPromptDismissed: z.boolean().default(false),
  /** True after the one-time coach cost tip is dismissed (S04). */
  coachTipDismissed: z.boolean().default(false),
  /** True after the first-time tier blurb is dismissed (S08). */
  tierBlurbSeen: z.boolean().default(false),
  /** Remembered open/closed state for named collapsible panels (B06). */
  collapseOpen: collapseOpenSchema,
  skin: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .default('encore'),
  /** Last difficulty tier picked (v2); the daily opens at it. */
  tier: z.enum(['easy', 'medium', 'hard']).default('medium'),
});
export type SummitPrefs = z.infer<typeof summitPrefsSchema>;
export const SUMMIT_PREFS_DEFAULTS: SummitPrefs = summitPrefsSchema.parse({});

/** Unknown or invalid fields fall back to defaults one by one. */
export function parseSummitPrefs(raw: unknown): SummitPrefs {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: Record<string, unknown> = { ...SUMMIT_PREFS_DEFAULTS };
  for (const key of Object.keys(SUMMIT_PREFS_DEFAULTS) as Array<keyof SummitPrefs>) {
    const field = summitPrefsSchema.shape[key].safeParse(input[key]);
    if (field.success && input[key] !== undefined) out[key] = field.data;
  }
  return out as SummitPrefs;
}

export function loadSummitPrefs(): SummitPrefs {
  try {
    const raw = localStorage.getItem(SUMMIT_PREFS_KEY);
    return raw ? parseSummitPrefs(JSON.parse(raw) as unknown) : { ...SUMMIT_PREFS_DEFAULTS };
  } catch {
    return { ...SUMMIT_PREFS_DEFAULTS };
  }
}

export function saveSummitPrefs(prefs: SummitPrefs): void {
  const parsed = parseSummitPrefs(prefs);
  try {
    localStorage.setItem(SUMMIT_PREFS_KEY, JSON.stringify(parsed));
  } catch {
    // ignore quota / private mode
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SUMMIT_PREFS_EVENT, { detail: parsed }));
  }
}

/** Reset Summit prefs to defaults (S03). */
export function resetSummitPrefs(): SummitPrefs {
  const next = { ...SUMMIT_PREFS_DEFAULTS };
  saveSummitPrefs(next);
  return next;
}

/** Export current Summit prefs as JSON text (S03). */
export function exportSummitPrefsJson(prefs: SummitPrefs = loadSummitPrefs()): string {
  return `${JSON.stringify(parseSummitPrefs(prefs), null, 2)}\n`;
}

/** Import Summit prefs from JSON text; invalid payloads return null (S03). */
export function importSummitPrefsJson(text: string): SummitPrefs | null {
  try {
    const parsed = parseSummitPrefs(JSON.parse(text) as unknown);
    saveSummitPrefs(parsed);
    return parsed;
  } catch {
    return null;
  }
}

/** Read a remembered collapse open flag; undefined means use the UI default (B06). */
export function collapseOpenPref(prefs: SummitPrefs, id: SummitCollapseId): boolean | undefined {
  return prefs.collapseOpen[id];
}

/** Stored music slider, before the quiet playback scale. */
export function summitMusicVolume(prefs: Pick<SummitPrefs, 'musicVolume'>): number {
  return Math.min(1, Math.max(0, prefs.musicVolume));
}

export function useSummitPrefs(): {
  prefs: SummitPrefs;
  updatePrefs: (patch: Partial<SummitPrefs>) => void;
} {
  const [prefs, setPrefs] = useState(() => loadSummitPrefs());
  useEffect(() => {
    const refresh = () => setPrefs(loadSummitPrefs());
    const onStorage = (e: StorageEvent) => {
      if (e.key === SUMMIT_PREFS_KEY) refresh();
    };
    window.addEventListener(SUMMIT_PREFS_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SUMMIT_PREFS_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const updatePrefs = useCallback((patch: Partial<SummitPrefs>) => {
    setPrefs((current) => {
      const next = parseSummitPrefs({ ...current, ...patch });
      saveSummitPrefs(next);
      for (const key of Object.keys(patch)) {
        track('settings.change', { gameId: 'summit', key, value: next[key as keyof SummitPrefs] });
      }
      return next;
    });
  }, []);
  return { prefs, updatePrefs };
}
