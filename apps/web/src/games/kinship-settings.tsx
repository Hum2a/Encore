import { useGamePrefs } from '../lib/game-prefs.js';
import './kinship-board.css';

export function KinshipSettingsPanel() {
  const { prefs, updatePrefs: update, resetPrefs: reset } = useGamePrefs('kinship');
  return (
    <section className="kinship-settings">
      <h2>Play preferences</h2>
      <p>Choose difficulty on the puzzle page. These preferences are saved on this device.</p>
      <label>
        <input
          type="checkbox"
          checked={prefs.assistive}
          onChange={(event) => update({ assistive: event.target.checked })}
        />{' '}
        Larger targets
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.celebration}
          onChange={(event) => update({ celebration: event.target.checked })}
        />{' '}
        Celebrate a solve
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.soundsEnabled}
          onChange={(event) => update({ soundsEnabled: event.target.checked })}
        />{' '}
        Game sounds
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.haptics}
          onChange={(event) => update({ haptics: event.target.checked })}
        />{' '}
        Haptic feedback
      </label>
      <button type="button" className="encore-shell-action encore-focus-ring" onClick={reset}>
        Reset preferences
      </button>
    </section>
  );
}
