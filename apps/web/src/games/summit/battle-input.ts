/** Hotkeys and inline hints for Summit battle controls (Wave 1 QoL). */

/** Move index from digit keys 1-4, or null if not a move hotkey. */
export function moveHotkeyIndex(key: string): number | null {
  if (key.length !== 1 || key < '1' || key > '4') return null;
  return Number(key) - 1;
}

/**
 * Party slot to switch to from 5-6 (first two legal switches) or Shift+1-6 (party slot).
 * Returns null when the key does not map to a legal switch.
 */
export function switchHotkeySlot(
  key: string,
  shiftKey: boolean,
  allowed: readonly number[],
): number | null {
  if (key.length !== 1 || key < '1' || key > '6') return null;
  const digit = Number(key);
  if (shiftKey) {
    const slot = digit - 1;
    return allowed.includes(slot) ? slot : null;
  }
  if (digit === 5) return allowed[0] ?? null;
  if (digit === 6) return allowed[1] ?? null;
  return null;
}

export interface SwitchDisabledHintInput {
  canSwitch: boolean;
  needSwitch: boolean;
  playing: boolean;
  busy: boolean;
  readOnly: boolean;
  battleReady: boolean;
  allowed: readonly number[];
  party: readonly { fainted: boolean; active: boolean }[];
}

/** Short line under the Pokémon button when switching is not available. */
export function switchDisabledHint(input: SwitchDisabledHintInput): string | null {
  const menuLocked =
    input.playing || input.busy || input.readOnly || !input.battleReady || input.needSwitch;
  if (input.canSwitch && !menuLocked) return null;

  if (input.playing) return 'Wait for the battle text to finish.';
  if (input.busy) return 'Wait for the battle engine.';
  if (input.needSwitch) return 'Pick your next Pokémon from the switch list.';
  if (!input.canSwitch) {
    const benchHealthy = input.party.some((mon) => !mon.fainted && !mon.active);
    if (!benchHealthy) return 'No healthy Pokémon left to switch in.';
    return "You can't switch out (trapped or locked in).";
  }
  if (menuLocked) return 'Switching is not available right now.';
  return null;
}
