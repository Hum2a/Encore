import { useAtlasPrefs } from './atlas-prefs.js';
import './atlas-board.css';

export function AtlasSettingsPanel() {
  const { prefs, updatePrefs, resetPrefs } = useAtlasPrefs();
  return (
    <section className="atlas-settings kinship-settings">
      <h2>Play preferences</h2>
      <p>Atlas uses a single medium difficulty. These preferences are saved on this device.</p>
      <label>
        <input
          type="checkbox"
          checked={prefs.colourBlind}
          onChange={(event) => updatePrefs({ colourBlind: event.target.checked })}
        />{' '}
        Colour-blind heat as labelled steps 1 to 5
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.distanceWords}
          onChange={(event) => updatePrefs({ distanceWords: event.target.checked })}
        />{' '}
        Distance in words: neighbouring, same region, or far
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.excludeWeekSolved}
          onChange={(event) => updatePrefs({ excludeWeekSolved: event.target.checked })}
        />{' '}
        Practice: exclude countries I have already solved this week
      </label>
      <button type="button" className="encore-shell-action encore-focus-ring" onClick={resetPrefs}>
        Reset preferences
      </button>
    </section>
  );
}
