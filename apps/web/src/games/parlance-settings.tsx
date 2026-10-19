import { useGamePrefs } from '../lib/game-prefs.js';
import './kinship-board.css';

export function ParlanceSettingsPanel() {
  const { prefs, updatePrefs, resetPrefs } = useGamePrefs('parlance');
  return (
    <section className="kinship-settings">
      <h2>Play preferences</h2>
      <p>Choose difficulty on the puzzle page. All languages remain available as guesses.</p>
      <label>
        <input
          type="checkbox"
          checked={prefs.assistive}
          onChange={(event) => updatePrefs({ assistive: event.target.checked })}
        />{' '}
        Larger targets
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.celebration}
          onChange={(event) => updatePrefs({ celebration: event.target.checked })}
        />
        Celebrate a solve
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.soundsEnabled}
          onChange={(event) => updatePrefs({ soundsEnabled: event.target.checked })}
        />
        Game sounds
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.haptics}
          onChange={(event) => updatePrefs({ haptics: event.target.checked })}
        />
        Haptic feedback
      </label>
      <p>
        <button
          type="button"
          className="encore-shell-action encore-focus-ring"
          onClick={resetPrefs}
        >
          Reset preferences
        </button>
      </p>
      <p>
        Relationships follow the pinned Glottolog edition. Use the reference tree to explore
        families and sources. Isolates have no documented relatives in this edition.
      </p>
    </section>
  );
}
