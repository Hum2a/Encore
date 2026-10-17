import { useGamePrefs } from '../lib/game-prefs.js';
import './kinship-board.css';

export function StackSettingsPanel() {
  const { prefs, updatePrefs, resetPrefs } = useGamePrefs('stack');
  return (
    <section className="kinship-settings">
      <h2>Play preferences</h2>
      <p>Choose difficulty on the puzzle page. All technologies remain available as guesses.</p>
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
        Each technology has one home in our curated map. Use the reference tree on the board to
        explore every branch and its official sources.
      </p>
    </section>
  );
}
