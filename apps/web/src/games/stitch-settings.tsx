import { useMemo } from 'react';
import {
  ZIP_PREFS_DEFAULTS,
  type StitchPathStyle,
  type ZipPresetId,
  type ZipTone,
  useGamePrefs,
  stitchShellCssVars,
} from '../lib/game-prefs.js';
import {
  playGameSfx,
  SOUND_PACK_TONE_NOTE,
  unlockGameSfx,
  type SfxEvent,
} from '../lib/game-sfx.js';

const PRESETS: { id: ZipPresetId; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'highContrast', label: 'High contrast' },
  { id: 'soft', label: 'Soft' },
  { id: 'neon', label: 'Neon' },
];

const COLORS: { key: keyof typeof ZIP_PREFS_DEFAULTS; label: string }[] = [
  { key: 'pathColor', label: 'Path' },
  { key: 'visitedFill', label: 'Visited cells' },
  { key: 'headRing', label: 'Head ring' },
  { key: 'waypointFill', label: 'Waypoints' },
  { key: 'wallColor', label: 'Walls' },
  { key: 'panelBg', label: 'Panel' },
  { key: 'boardBg', label: 'Board' },
];

const PATH_STYLES: { id: StitchPathStyle; label: string }[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'dashed', label: 'Dashed' },
  { id: 'glow', label: 'Glow' },
];

const TONES: { id: ZipTone; label: string }[] = [
  { id: 'soft', label: 'Soft' },
  { id: 'bright', label: 'Bright' },
  { id: 'arcade', label: 'Arcade' },
];

const TEST_SOUNDS: { event: SfxEvent; label: string }[] = [
  { event: 'move', label: 'Move' },
  { event: 'illegal', label: 'Illegal' },
  { event: 'waypoint', label: 'Waypoint' },
  { event: 'solve', label: 'Solve' },
  { event: 'undo', label: 'Undo' },
  { event: 'hint', label: 'Hint' },
];

function PreviewBoard({
  pathColor,
  visitedFill,
  headRing,
  waypointFill,
  wallColor,
  boardBg,
  pathStyle,
}: {
  pathColor: string;
  visitedFill: string;
  headRing: string;
  waypointFill: string;
  wallColor: string;
  boardBg: string;
  pathStyle: StitchPathStyle;
}) {
  const cells = useMemo(() => {
    // Static 5×5 preview with a short L-shaped path.
    const path = new Set([0, 1, 2, 7, 12]);
    const head = 12;
    const labels = new Map<number, number>([
      [0, 1],
      [12, 2],
      [24, 3],
    ]);
    return Array.from({ length: 25 }, (_, i) => ({
      i,
      onPath: path.has(i),
      isHead: i === head,
      label: labels.get(i),
      wallR: i % 5 !== 4 && (i === 1 || i === 7),
      wallB: i < 20 && i === 2,
    }));
  }, []);

  return (
    <div
      className="stitch-settings__preview-board"
      style={{
        background: boardBg,
        ['--stitch-path' as string]: pathColor,
        ['--encore-cell-trace' as string]: pathColor,
      }}
      aria-hidden
    >
      <div className="stitch-settings__preview-grid">
        {cells.map((c) => (
          <div
            key={c.i}
            className={[
              'stitch-settings__preview-cell',
              c.onPath ? 'stitch-settings__preview-cell--visited' : '',
              c.isHead ? 'stitch-settings__preview-cell--head' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{
              background: c.isHead
                ? `color-mix(in srgb, ${visitedFill} 70%, ${pathColor})`
                : c.onPath
                  ? visitedFill
                  : boardBg,
              boxShadow: [
                c.isHead ? `inset 0 0 0 2px ${headRing}` : '',
                c.wallR ? `inset -3px 0 0 0 ${wallColor}` : '',
                c.wallB ? `inset 0 -3px 0 0 ${wallColor}` : '',
              ]
                .filter(Boolean)
                .join(', '),
            }}
          >
            {c.label !== undefined ? (
              <span style={{ background: waypointFill }}>{c.label}</span>
            ) : null}
          </div>
        ))}
      </div>
      <svg className="stitch-settings__preview-path" viewBox="0 0 100 100">
        <polyline
          points="10,10 30,10 50,10 50,30 50,50"
          fill="none"
          stroke={pathColor}
          strokeWidth={pathStyle === 'glow' ? 5 : 4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={pathStyle === 'dashed' ? '6 5' : undefined}
          style={pathStyle === 'glow' ? { filter: `drop-shadow(0 0 4px ${pathColor})` } : undefined}
        />
      </svg>
    </div>
  );
}

export function StitchSettingsPanel() {
  const { prefs, updatePrefs, applyPreset, resetPrefs } = useGamePrefs('stitch');

  const sfx = {
    enabled: prefs.soundsEnabled,
    volume: prefs.volume,
    tone: prefs.tone,
  };

  return (
    <div className="stitch-settings" style={stitchShellCssVars(prefs)}>
      <section className="stitch-settings__section" aria-labelledby="stitch-settings-preview">
        <h2 id="stitch-settings-preview">Preview</h2>
        <PreviewBoard
          pathColor={prefs.pathColor}
          visitedFill={prefs.visitedFill}
          headRing={prefs.headRing}
          waypointFill={prefs.waypointFill}
          wallColor={prefs.wallColor}
          boardBg={prefs.boardBg}
          pathStyle={prefs.pathStyle}
        />
      </section>

      <section className="stitch-settings__section" aria-labelledby="stitch-settings-presets">
        <h2 id="stitch-settings-presets">Presets</h2>
        <div className="stitch-settings__presets" role="group" aria-label="Style presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`stitch-settings__chip encore-focus-ring${prefs.preset === p.id ? ' stitch-settings__chip--active' : ''}`}
              onClick={() => applyPreset(p.id)}
            >
              {p.label}
            </button>
          ))}
          {prefs.preset === 'custom' ? (
            <span className="stitch-settings__chip stitch-settings__chip--muted">Custom</span>
          ) : null}
        </div>
      </section>

      <section className="stitch-settings__section" aria-labelledby="stitch-settings-colors">
        <h2 id="stitch-settings-colors">Colors</h2>
        <div className="stitch-settings__colors">
          {COLORS.map(({ key, label }) => (
            <label key={key} className="stitch-settings__color">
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

      <section className="stitch-settings__section" aria-labelledby="stitch-settings-path">
        <h2 id="stitch-settings-path">Path</h2>
        <label className="stitch-settings__slider">
          <span>Width ({prefs.pathWidth})</span>
          <input
            type="range"
            min={4}
            max={12}
            step={1}
            value={prefs.pathWidth}
            onChange={(e) => updatePrefs({ pathWidth: Number(e.target.value) })}
          />
        </label>
        <div className="stitch-settings__presets" role="group" aria-label="Path style">
          {PATH_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`stitch-settings__chip encore-focus-ring${prefs.pathStyle === s.id ? ' stitch-settings__chip--active' : ''}`}
              onClick={() => updatePrefs({ pathStyle: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <section className="stitch-settings__section" aria-labelledby="stitch-settings-effects">
        <h2 id="stitch-settings-effects">Effects</h2>
        <div className="stitch-settings__toggles">
          {(
            [
              ['celebration', 'Victory celebration'],
              ['confetti', 'Confetti'],
              ['pathPulse', 'Path pulse'],
              ['illegalShake', 'Illegal-move shake'],
              ['haptics', 'Haptics'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="stitch-settings__toggle">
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

      <section className="stitch-settings__section" aria-labelledby="stitch-settings-sound">
        <h2 id="stitch-settings-sound">Sound</h2>
        <label className="stitch-settings__toggle">
          <input
            type="checkbox"
            checked={prefs.soundsEnabled}
            onChange={(e) => updatePrefs({ soundsEnabled: e.target.checked })}
          />
          Enable sounds
        </label>
        <label className="stitch-settings__slider">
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
        <p>{SOUND_PACK_TONE_NOTE}</p>
        <div className="stitch-settings__presets" role="group" aria-label="Tone">
          {TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`stitch-settings__chip encore-focus-ring${prefs.tone === t.id ? ' stitch-settings__chip--active' : ''}`}
              onClick={() => updatePrefs({ tone: t.id })}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="stitch-settings__presets">
          {TEST_SOUNDS.map(({ event, label }) => (
            <button
              key={event}
              type="button"
              className="stitch-settings__chip encore-focus-ring"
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

      <section className="stitch-settings__section" aria-labelledby="stitch-settings-a11y">
        <h2 id="stitch-settings-a11y">Accessibility</h2>
        <div className="stitch-settings__toggles">
          <label className="stitch-settings__toggle">
            <input
              type="checkbox"
              checked={prefs.assistive}
              onChange={(e) => updatePrefs({ assistive: e.target.checked })}
            />
            Larger targets
          </label>
          <label className="stitch-settings__toggle">
            <input
              type="checkbox"
              checked={prefs.coachHints}
              onChange={(e) => updatePrefs({ coachHints: e.target.checked })}
            />
            Coach hints
          </label>
        </div>
      </section>

      <div className="stitch-settings__footer">
        <button
          type="button"
          className="encore-action encore-focus-ring"
          onClick={() => resetPrefs()}
        >
          Reset to defaults
        </button>
      </div>
    </div>
  );
}
