import { vibrate } from '@encore/ui-kit';
import { useRef, useState } from 'react';
import {
  exportSummitPrefsJson,
  importSummitPrefsJson,
  resetSummitPrefs,
  useSummitPrefs,
  type SummitPrefs,
} from '../lib/game-prefs.js';
import { playBattleSfx, unlockGameSfx } from '../lib/game-sfx.js';
import { SummitTierPicker } from '../routes/summit-tier-picker.js';
import { useSummitQolPrefs } from './summit/qol-local.js';

/** Skin ids and names (kept here so the settings route does not load skin CSS). */
const SKIN_OPTIONS: ReadonlyArray<{ id: string; name: string }> = [
  { id: 'encore', name: 'Encore' },
  { id: 'gba-classic', name: 'GBA classic' },
  { id: 'gen5-animated', name: 'Gen 5 animated (still sprites with reduced motion)' },
];

type Toggle = Extract<
  keyof SummitPrefs,
  'autoAdvance' | 'instantText' | 'animations' | 'damageRanges' | 'sound' | 'haptics'
>;
const TOGGLES: ReadonlyArray<{ key: Toggle; label: string; hint: string }> = [
  {
    key: 'autoAdvance',
    label: 'Auto-advance messages',
    hint: 'Off: tap or press Enter for each message.',
  },
  {
    key: 'instantText',
    label: 'Instant text',
    hint: 'Show each message in full at once (no typewriter), even at Normal speed.',
  },
  { key: 'damageRanges', label: 'Show damage ranges', hint: 'Expected damage on the move panel.' },
  {
    key: 'animations',
    label: 'Battle animations',
    hint: 'Always off when your device asks for reduced motion.',
  },
  { key: 'sound', label: 'Battle sound effects', hint: 'Move hits, faints and other battle cues.' },
  {
    key: 'haptics',
    label: 'Haptic feedback',
    hint: 'A short buzz on knockouts (supported phones).',
  },
];

function pct(value: number): number {
  return Math.round(value * 100);
}

function fromPct(value: number): number {
  return Math.min(1, Math.max(0, value / 100));
}

export function SummitSettingsPanel() {
  const { prefs, updatePrefs } = useSummitPrefs();
  const qol = useSummitQolPrefs();
  const importRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [tierBlurbOpen, setTierBlurbOpen] = useState(false);

  const onTierChange = (tier: string) => {
    if (tier !== prefs.tier && !prefs.tierBlurbSeen) setTierBlurbOpen(true);
    updatePrefs({ tier: tier as SummitPrefs['tier'] });
  };

  const dismissTierBlurb = () => {
    setTierBlurbOpen(false);
    updatePrefs({ tierBlurbSeen: true });
  };

  const testSfx = () => {
    unlockGameSfx();
    playBattleSfx('move', { enabled: true, volume: prefs.sfxVolume });
  };

  const testHaptics = () => {
    vibrate(35, prefs.haptics);
  };

  const copyPrefs = async () => {
    const json = exportSummitPrefsJson(prefs);
    try {
      await navigator.clipboard.writeText(json);
      setImportStatus('Prefs copied to clipboard.');
    } catch {
      setImportStatus('Could not copy prefs. Try export from a desktop browser.');
    }
  };

  const onImportFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const next = importSummitPrefsJson(text);
    setImportStatus(next ? 'Prefs imported.' : 'That file is not valid Summit prefs JSON.');
    if (importRef.current) importRef.current.value = '';
  };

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
          onChange={onTierChange}
        />
        {tierBlurbOpen ? (
          <div className="summit-settings__blurb" role="note">
            <p>
              Switching tier keeps today&apos;s six the same. Only the trainer&apos;s AI and, on
              Hard, its levels change. Each tier has its own daily attempt and streak.
            </p>
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={dismissTierBlurb}
            >
              Got it
            </button>
          </div>
        ) : null}
      </fieldset>
      <fieldset>
        <legend>Battle layout</legend>
        <label>
          <input
            type="radio"
            name="summit-density"
            checked={qol.prefs.battleDensity === 'comfortable'}
            onChange={() => qol.update({ battleDensity: 'comfortable' })}
          />{' '}
          Comfortable
        </label>
        <label>
          <input
            type="radio"
            name="summit-density"
            checked={qol.prefs.battleDensity === 'compact'}
            onChange={() => qol.update({ battleDensity: 'compact' })}
          />{' '}
          Compact
        </label>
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
            {speed === 'normal' ? 'Normal' : speed === 'fast' ? 'Fast (2×)' : 'Turbo (4×)'}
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
      <fieldset className="summit-settings__volume">
        <legend>Volume</legend>
        <label>
          <input
            type="checkbox"
            checked={prefs.music}
            onChange={(event) => {
              if (event.target.checked) unlockGameSfx();
              updatePrefs({ music: event.target.checked });
            }}
          />{' '}
          Battle music
          <small> Off until you turn it on. Plays quietly during a battle.</small>
        </label>
        <label>
          Music{' '}
          <input
            type="range"
            min={0}
            max={100}
            value={pct(prefs.musicVolume)}
            onChange={(event) => updatePrefs({ musicVolume: fromPct(Number(event.target.value)) })}
          />{' '}
          {pct(prefs.musicVolume)}%
          <small> Quieter than the slider reads. The track stays soft at 100%.</small>
        </label>
        <label>
          Sound effects{' '}
          <input
            type="range"
            min={0}
            max={100}
            value={pct(prefs.sfxVolume)}
            onChange={(event) => updatePrefs({ sfxVolume: fromPct(Number(event.target.value)) })}
          />{' '}
          {pct(prefs.sfxVolume)}%
        </label>
        <div className="summit-settings__tests">
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={testSfx}
          >
            Test sound effect
          </button>
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={testHaptics}
          >
            Test haptic buzz
          </button>
        </div>
      </fieldset>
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
      <fieldset className="summit-settings__data">
        <legend>Backup</legend>
        <p>Copy or restore these prefs on another device.</p>
        <div className="summit-settings__data-actions">
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={copyPrefs}
          >
            Copy prefs JSON
          </button>
          <label className="summit-settings__import">
            Import prefs JSON
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              onChange={(event) => void onImportFile(event.target.files?.[0])}
            />
          </label>
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            onClick={() => {
              if (window.confirm('Reset all Summit prefs on this device to defaults?')) {
                resetSummitPrefs();
                setImportStatus('Prefs reset to defaults.');
              }
            }}
          >
            Reset to defaults
          </button>
        </div>
        {importStatus ? (
          <p className="summit-settings__status" role="status">
            {importStatus}
          </p>
        ) : null}
      </fieldset>
    </section>
  );
}
