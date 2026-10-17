import { useSyncExternalStore } from 'react';
import { useGamePrefs } from '../lib/game-prefs.js';
import {
  readKinshipNameStyle,
  subscribeKinshipNameStyle,
  writeKinshipNameStyle,
} from './kinship-name-pref.js';
import './kinship-board.css';

export function KinshipSettingsPanel() {
  const { prefs, updatePrefs: update, resetPrefs: reset } = useGamePrefs('kinship');
  const nameStyle = useSyncExternalStore(
    subscribeKinshipNameStyle,
    readKinshipNameStyle,
    () => 'common' as const,
  );
  return (
    <section className="kinship-settings">
      <h2>Play preferences</h2>
      <p>Choose difficulty on the puzzle page. These preferences are saved on this device.</p>
      <fieldset className="kinship-name-pref">
        <legend>Species names</legend>
        <label>
          <input
            type="radio"
            name="kinship-names"
            checked={nameStyle === 'common'}
            onChange={() => writeKinshipNameStyle('common')}
          />{' '}
          Common names
        </label>
        <label>
          <input
            type="radio"
            name="kinship-names"
            checked={nameStyle === 'scientific'}
            onChange={() => writeKinshipNameStyle('scientific')}
          />{' '}
          Scientific names
        </label>
      </fieldset>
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
      <button
        type="button"
        className="encore-shell-action encore-focus-ring"
        onClick={() => {
          reset();
          writeKinshipNameStyle('common');
        }}
      >
        Reset preferences
      </button>
    </section>
  );
}
