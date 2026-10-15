import { useSummitPrefs, type SummitPrefs } from '../lib/game-prefs.js';
import { SummitTierPicker } from '../routes/summit-tier-picker.js';

/** Skin ids and names (kept here so the settings route does not load skin CSS). */
const SKIN_OPTIONS: ReadonlyArray<{ id: string; name: string }> = [
  { id: 'encore', name: 'Encore' },
  { id: 'gba-classic', name: 'GBA classic' },
  { id: 'gen5-animated', name: 'Gen 5 animated (still sprites with reduced motion)' },
];

type Toggle = Extract<
  keyof SummitPrefs,
  'autoAdvance' | 'animations' | 'damageRanges' | 'sound' | 'haptics'
>;
const TOGGLES: ReadonlyArray<{ key: Toggle; label: string; hint: string }> = [
  {
    key: 'autoAdvance',
    label: 'Auto-advance messages',
    hint: 'Off: tap or press Enter for each message.',
  },
  { key: 'damageRanges', label: 'Show damage ranges', hint: 'Expected damage on the move panel.' },
  {
    key: 'animations',
    label: 'Battle animations',
    hint: 'Always off when your device asks for reduced motion.',
  },
  { key: 'sound', label: 'Sounds', hint: 'Battle sound effects.' },
  {
    key: 'haptics',
    label: 'Haptic feedback',
    hint: 'A short buzz on knockouts (supported phones).',
  },
];

export function SummitSettingsPanel() {
  const { prefs, updatePrefs } = useSummitPrefs();
  return (
    <section className="kinship-settings summit-settings">
      <h2>Battle preferences</h2>
      <p>These are saved on this device.</p>
      <fieldset className="summit-settings__tiers">
        <legend>Difficulty</legend>
        <p className="summit-settings__tier-note">
          Easy, Medium and Hard share the same six each day. Each tier keeps its own daily, streak
          and leaderboard.
        </p>
        <SummitTierPicker
          value={prefs.tier}
          options={['easy', 'medium', 'hard']}
          onChange={(tier) => updatePrefs({ tier: tier as SummitPrefs['tier'] })}
        />
      </fieldset>
      <fieldset>
        <legend>Text speed</legend>
        {(['normal', 'fast', 'turbo'] as const).map((speed) => (
          <label key={speed}>
            <input
              type="radio"
              name="summit-text-speed"
              checked={prefs.textSpeed === speed}
              onChange={() => updatePrefs({ textSpeed: speed })}
            />{' '}
            {speed === 'normal' ? 'Normal' : speed === 'fast' ? 'Fast' : 'Very fast'}
          </label>
        ))}
      </fieldset>
      {TOGGLES.map((toggle) => (
        <label key={toggle.key}>
          <input
            type="checkbox"
            checked={prefs[toggle.key]}
            onChange={(event) => updatePrefs({ [toggle.key]: event.target.checked })}
          />{' '}
          {toggle.label}
          <small> {toggle.hint}</small>
        </label>
      ))}
      <label>
        Skin{' '}
        <select value={prefs.skin} onChange={(event) => updatePrefs({ skin: event.target.value })}>
          {SKIN_OPTIONS.map((skin) => (
            <option key={skin.id} value={skin.id}>
              {skin.name}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
