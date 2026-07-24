import { useMemo } from 'react';
import {
  ZIP_PREFS_DEFAULTS,
  type ZipPresetId,
  type ZipTone,
  patchesShellCssVars,
  useGamePrefs,
} from '../lib/game-prefs.js';
import { playGameSfx, unlockGameSfx, type SfxEvent } from '../lib/game-sfx.js';
import { PATCHES_REGION_COLORS } from './patches-board.js';

const PRESETS: { id: ZipPresetId; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'highContrast', label: 'High contrast' },
  { id: 'soft', label: 'Soft' },
  { id: 'neon', label: 'Neon' },
];

const COLORS: { key: keyof typeof ZIP_PREFS_DEFAULTS; label: string }[] = [
  { key: 'pathColor', label: 'Accent' },
  { key: 'visitedFill', label: 'Region tint' },
  { key: 'waypointFill', label: 'Seed label' },
  { key: 'panelBg', label: 'Panel' },
  { key: 'boardBg', label: 'Board' },
];

const TONES: { id: ZipTone; label: string }[] = [
  { id: 'soft', label: 'Soft' },
  { id: 'bright', label: 'Bright' },
  { id: 'arcade', label: 'Arcade' },
];

const TEST_SOUNDS: { event: SfxEvent; label: string }[] = [
  { event: 'move', label: 'Place' },
  { event: 'illegal', label: 'Illegal' },
  { event: 'solve', label: 'Solve' },
  { event: 'undo', label: 'Undo' },
  { event: 'hint', label: 'Hint' },
];

function PreviewBoard({
  visitedFill,
  waypointFill,
  boardBg,
  pathColor,
}: {
  visitedFill: string;
  waypointFill: string;
  boardBg: string;
  pathColor: string;
}) {
  const cells = useMemo(() => {
    const seeds = new Map<number, { size: number; shape: string; color: string }>([
      [0, { size: 4, shape: 'square', color: PATCHES_REGION_COLORS[0]! }],
      [2, { size: 4, shape: 'wide', color: PATCHES_REGION_COLORS[1]! }],
      [8, { size: 2, shape: 'any', color: PATCHES_REGION_COLORS[3]! }],
      [12, { size: 4, shape: 'tall', color: PATCHES_REGION_COLORS[4]! }],
    ]);
    return Array.from({ length: 16 }, (_, i) => ({ i, seed: seeds.get(i) }));
  }, []);

  return (
    <div
      className="patches-settings__preview-board"
      style={{ background: boardBg, ['--patches-accent' as string]: pathColor }}
      aria-hidden
    >
      <div className="patches-settings__preview-grid">
        {cells.map((c) => (
          <div
            key={c.i}
            className="patches-settings__preview-cell"
            style={{ background: visitedFill === boardBg ? boardBg : '#fff' }}
          >
            {c.seed ? (
              <span
                className={`patches-seed patches-seed--${c.seed.shape}`}
                style={{ background: c.seed.color, color: waypointFill }}
              >
                <span className="patches-seed__size">{c.seed.size}</span>
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PatchesSettingsPanel() {
  const { prefs, updatePrefs, applyPreset, resetPrefs } = useGamePrefs('patches');

  const sfx = {
    enabled: prefs.soundsEnabled,
    volume: prefs.volume,
    tone: prefs.tone,
  };

  return (
    <div className="zip-settings patches-settings" style={patchesShellCssVars(prefs)}>
      <section className="zip-settings__section" aria-labelledby="patches-settings-preview">
        <h2 id="patches-settings-preview">Preview</h2>
        <PreviewBoard
          visitedFill={prefs.visitedFill}
          waypointFill={prefs.waypointFill}
          boardBg={prefs.boardBg}
          pathColor={prefs.pathColor}
        />
      </section>

      <section className="zip-settings__section" aria-labelledby="patches-settings-presets">
        <h2 id="patches-settings-presets">Presets</h2>
        <div className="zip-settings__presets" role="group" aria-label="Style presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`zip-settings__chip encore-focus-ring${prefs.preset === p.id ? ' zip-settings__chip--active' : ''}`}
              onClick={() => applyPreset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      <section className="zip-settings__section" aria-labelledby="patches-settings-colors">
        <h2 id="patches-settings-colors">Colors</h2>
        <div className="zip-settings__colors">
          {COLORS.map(({ key, label }) => (
            <label key={key} className="zip-settings__color">
              <span>{label}</span>
              <input
                type="color"
                value={String(prefs[key])}
                onChange={(e) => updatePrefs({ [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="zip-settings__section" aria-labelledby="patches-settings-effects">
        <h2 id="patches-settings-effects">Effects</h2>
        <div className="zip-settings__toggles">
          {(
            [
              ['celebration', 'Victory celebration'],
              ['confetti', 'Confetti'],
              ['illegalShake', 'Illegal-move shake'],
              ['haptics', 'Haptics'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="zip-settings__toggle">
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) => updatePrefs({ [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      <section className="zip-settings__section" aria-labelledby="patches-settings-sound">
        <h2 id="patches-settings-sound">Sound</h2>
        <label className="zip-settings__toggle">
          <input
            type="checkbox"
            checked={prefs.soundsEnabled}
            onChange={(e) => updatePrefs({ soundsEnabled: e.target.checked })}
          />
          Enable sounds
        </label>
        <label className="zip-settings__slider">
          <span>Volume ({Math.round(prefs.volume * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={prefs.volume}
            disabled={!prefs.soundsEnabled}
            onChange={(e) => updatePrefs({ volume: Number(e.target.value) })}
          />
        </label>
        <div className="zip-settings__presets" role="group" aria-label="Tone">
          {TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`zip-settings__chip encore-focus-ring${prefs.tone === t.id ? ' zip-settings__chip--active' : ''}`}
              onClick={() => updatePrefs({ tone: t.id })}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="zip-settings__presets">
          {TEST_SOUNDS.map(({ event, label }) => (
            <button
              key={event}
              type="button"
              className="zip-settings__chip encore-focus-ring"
              disabled={!prefs.soundsEnabled}
              onClick={() => {
                unlockGameSfx();
                playGameSfx(event, { ...sfx, enabled: true });
              }}
            >
              Test {label}
            </button>
          ))}
        </div>
      </section>

      <section className="zip-settings__section" aria-labelledby="patches-settings-a11y">
        <h2 id="patches-settings-a11y">Accessibility</h2>
        <div className="zip-settings__toggles">
          <label className="zip-settings__toggle">
            <input
              type="checkbox"
              checked={prefs.assistive}
              onChange={(e) => updatePrefs({ assistive: e.target.checked })}
            />
            Larger targets
          </label>
          <label className="zip-settings__toggle">
            <input
              type="checkbox"
              checked={prefs.coachHints}
              onChange={(e) => updatePrefs({ coachHints: e.target.checked })}
            />
            Coach hints
          </label>
        </div>
      </section>

      <div className="zip-settings__footer">
        <button type="button" className="zip-action encore-focus-ring" onClick={() => resetPrefs()}>
          Reset to defaults
        </button>
      </div>
    </div>
  );
}
