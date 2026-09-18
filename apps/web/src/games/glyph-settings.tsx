import { useGamePrefs } from '../lib/game-prefs.js';

export function GlyphSettingsPanel({ gameId }: { gameId: string }) {
  const { prefs, updatePrefs, resetPrefs } = useGamePrefs(gameId);

  return (
    <section className="stitch-settings-panel" aria-label="Glyph settings">
      <label className="stitch-settings-toggle">
        <input
          type="checkbox"
          checked={prefs.hardMode}
          onChange={(e) => updatePrefs({ hardMode: e.target.checked })}
        />
        Hard mode (revealed marks must be reused)
      </label>
      <label className="stitch-settings-toggle">
        <input
          type="checkbox"
          checked={prefs.assistive}
          onChange={(e) => updatePrefs({ assistive: e.target.checked })}
        />
        High-contrast tile patterns
      </label>
      <label className="stitch-settings-toggle">
        <input
          type="checkbox"
          checked={prefs.celebration}
          onChange={(e) => updatePrefs({ celebration: e.target.checked })}
        />
        Celebrate a solve
      </label>
      <label className="stitch-settings-toggle">
        <input
          type="checkbox"
          checked={prefs.soundsEnabled}
          onChange={(e) => updatePrefs({ soundsEnabled: e.target.checked })}
        />
        Sounds
      </label>
      <button
        type="button"
        className="stitch-settings-page__reset encore-focus-ring"
        onClick={resetPrefs}
      >
        Reset settings
      </button>
    </section>
  );
}
