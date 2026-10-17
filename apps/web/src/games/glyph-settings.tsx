import { useEffect, useState } from 'react';
import {
  ZIP_PREFS_DEFAULTS,
  glyphShellCssVars,
  type ZipPresetId,
  type ZipTone,
  useGamePrefs,
} from '../lib/game-prefs.js';
import {
  playGameSfx,
  SOUND_PACK_TONE_NOTE,
  unlockGameSfx,
  type SfxEvent,
} from '../lib/game-sfx.js';
import { GlyphDrillPicker } from './glyph-drill-picker.js';
import { GLYPH_DRILL_IDS, GLYPH_DRILL_META } from './glyph-drills.js';
import { readDrillBests } from './letter-guess/qol.js';

const PRESETS: { id: ZipPresetId; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'highContrast', label: 'High contrast' },
  { id: 'soft', label: 'Soft' },
  { id: 'neon', label: 'Neon' },
];

const COLORS: {
  key: 'correctFill' | 'presentFill' | 'absentFill' | 'panelBg' | 'boardBg';
  label: string;
}[] = [
  { key: 'correctFill', label: 'Correct' },
  { key: 'presentFill', label: 'Present' },
  { key: 'absentFill', label: 'Absent' },
  { key: 'panelBg', label: 'Panel' },
  { key: 'boardBg', label: 'Board' },
];

const TONES: { id: ZipTone; label: string }[] = [
  { id: 'soft', label: 'Soft' },
  { id: 'bright', label: 'Bright' },
  { id: 'arcade', label: 'Arcade' },
];

const TEST_SOUNDS: { event: SfxEvent; label: string }[] = [
  { event: 'move', label: 'Type' },
  { event: 'illegal', label: 'Reject' },
  { event: 'word', label: 'Guess' },
  { event: 'solve', label: 'Solve' },
];

function PreviewBoard({
  correctFill,
  presentFill,
  absentFill,
  boardBg,
  assistive,
  hardMode,
}: {
  correctFill: string;
  presentFill: string;
  absentFill: string;
  boardBg: string;
  assistive: boolean;
  hardMode: boolean;
}) {
  const tiles: { ch: string; mark: 'correct' | 'present' | 'absent' | 'empty' }[] = [
    { ch: 'G', mark: 'correct' },
    { ch: 'L', mark: 'present' },
    { ch: 'Y', mark: 'absent' },
    { ch: 'P', mark: 'empty' },
    { ch: '', mark: 'empty' },
  ];
  const fill = {
    correct: correctFill,
    present: presentFill,
    absent: absentFill,
    empty: boardBg,
  };

  return (
    <div>
      <div className="glyph-settings__preview" style={{ background: boardBg }} aria-hidden>
        <div className="glyph-settings__preview-row">
          {tiles.map((tile, i) => (
            <span
              key={`${tile.ch}-${i}`}
              className={`glyph-tile glyph-tile--${tile.mark}${assistive && tile.mark !== 'empty' ? ' glyph-tile--assistive' : ''}`}
              style={{
                background: fill[tile.mark],
                borderColor: tile.mark === 'empty' ? undefined : fill[tile.mark],
                color: tile.mark === 'empty' ? undefined : '#fff',
              }}
            >
              {tile.ch}
            </span>
          ))}
        </div>
        <div className="glyph-settings__preview-keys">
          {(['G', 'L', 'Y'] as const).map((ch, i) => {
            const mark = tiles[i]!.mark;
            return (
              <span
                key={ch}
                className={`glyph-key glyph-key--${mark}`}
                style={{
                  background: fill[mark],
                  color: '#fff',
                  flex: '0 0 2.4rem',
                }}
              >
                {ch}
              </span>
            );
          })}
        </div>
      </div>
      {hardMode ? (
        <div className="glyph-settings__preview" style={{ background: boardBg }}>
          <p className="glyph-settings__hint">Ghost tiles before the next run</p>
          <div className="glyph-settings__preview-row" aria-hidden>
            {(['G', '', '', '', 'P'] as const).map((ch, i) => (
              <span
                key={`ghost-${i}`}
                className={ch ? 'glyph-tile glyph-tile--ghost' : 'glyph-tile glyph-tile--empty'}
              >
                {ch}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function GlyphSettingsPanel({ gameId }: { gameId: string }) {
  const { prefs, updatePrefs, applyPreset, resetPrefs } = useGamePrefs(gameId);
  const [drillBests, setDrillBests] = useState(() => readDrillBests());
  const sfx = {
    enabled: prefs.soundsEnabled,
    volume: prefs.volume,
    tone: prefs.tone,
  };

  useEffect(() => {
    const refresh = () => setDrillBests(readDrillBests());
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  return (
    <div className="stitch-settings" style={glyphShellCssVars(prefs)}>
      <section className="stitch-settings__section" aria-labelledby="glyph-settings-preview">
        <h2 id="glyph-settings-preview">Preview</h2>
        <PreviewBoard
          correctFill={prefs.correctFill}
          presentFill={prefs.presentFill}
          absentFill={prefs.absentFill}
          boardBg={prefs.boardBg}
          assistive={prefs.assistive}
          hardMode={prefs.hardMode}
        />
      </section>

      <section className="stitch-settings__section" aria-labelledby="glyph-settings-presets">
        <h2 id="glyph-settings-presets">Presets</h2>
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

      <section className="stitch-settings__section" aria-labelledby="glyph-settings-colors">
        <h2 id="glyph-settings-colors">Colors</h2>
        <div className="stitch-settings__colors">
          {COLORS.map(({ key, label }) => (
            <label key={key} className="stitch-settings__color">
              <span>{label}</span>
              <input
                type="color"
                value={String(prefs[key] ?? ZIP_PREFS_DEFAULTS[key])}
                onChange={(e) => updatePrefs({ [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="stitch-settings__section" aria-labelledby="glyph-settings-play">
        <h2 id="glyph-settings-play">Play</h2>
        <div className="stitch-settings__toggles">
          <label className="stitch-settings__toggle">
            <input
              type="checkbox"
              checked={prefs.hardMode}
              onChange={(e) => updatePrefs({ hardMode: e.target.checked })}
            />
            Hard mode
          </label>
        </div>
        <p className="glyph-settings__hint">
          Revealed correct letters stay in place, and every present letter must appear in later
          guesses. Changing this applies to the next puzzle, not a game already in progress.
        </p>
      </section>

      <section className="stitch-settings__section" aria-labelledby="glyph-settings-drills">
        <h2 id="glyph-settings-drills">Practice drills</h2>
        <p className="glyph-settings__hint">
          Practice only - no streaks, no new daily board. Opens a fresh practice puzzle with the
          drill rules applied.
        </p>
        <GlyphDrillPicker gameId={gameId} />
        <ul className="glyph-settings__hint" aria-label="Drill personal bests">
          {GLYPH_DRILL_IDS.map((id) => {
            const best = drillBests[id];
            return (
              <li key={id}>
                {GLYPH_DRILL_META[id].title}: {best != null ? `${best} guesses` : 'none yet'}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="stitch-settings__section" aria-labelledby="glyph-settings-effects">
        <h2 id="glyph-settings-effects">Effects</h2>
        <div className="stitch-settings__toggles">
          {(
            [
              ['celebration', 'Victory celebration'],
              ['pathPulse', 'Tile flip'],
              ['illegalShake', 'Reject shake'],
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

      <section className="stitch-settings__section" aria-labelledby="glyph-settings-sound">
        <h2 id="glyph-settings-sound">Sound</h2>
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

      <section className="stitch-settings__section" aria-labelledby="glyph-settings-a11y">
        <h2 id="glyph-settings-a11y">Accessibility</h2>
        <div className="stitch-settings__toggles">
          <label className="stitch-settings__toggle">
            <input
              type="checkbox"
              checked={prefs.assistive}
              onChange={(e) => updatePrefs({ assistive: e.target.checked })}
            />
            High-contrast patterns and larger keys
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
