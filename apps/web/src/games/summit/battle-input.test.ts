import { describe, expect, it } from 'vitest';
import { moveHotkeyIndex, switchDisabledHint, switchHotkeySlot } from './battle-input.js';

describe('moveHotkeyIndex', () => {
  it('maps 1-4 to move slots', () => {
    expect(moveHotkeyIndex('1')).toBe(0);
    expect(moveHotkeyIndex('4')).toBe(3);
    expect(moveHotkeyIndex('5')).toBeNull();
    expect(moveHotkeyIndex('a')).toBeNull();
  });
});

describe('switchHotkeySlot', () => {
  const allowed = [2, 4, 5];

  it('maps 5 and 6 to the first two legal switches', () => {
    expect(switchHotkeySlot('5', false, allowed)).toBe(2);
    expect(switchHotkeySlot('6', false, allowed)).toBe(4);
    expect(switchHotkeySlot('6', false, [3])).toBeNull();
  });

  it('maps Shift+1-6 to party slots when allowed', () => {
    expect(switchHotkeySlot('3', true, allowed)).toBe(2);
    expect(switchHotkeySlot('1', true, allowed)).toBeNull();
  });
});

describe('switchDisabledHint', () => {
  const party = [
    { fainted: false, active: true },
    { fainted: false, active: false },
    { fainted: true, active: false },
  ];

  it('is null when switching is allowed', () => {
    expect(
      switchDisabledHint({
        canSwitch: true,
        needSwitch: false,
        playing: false,
        busy: false,
        readOnly: false,
        battleReady: true,
        allowed: [1],
        party,
      }),
    ).toBeNull();
  });

  it('explains trapped vs no bench', () => {
    expect(
      switchDisabledHint({
        canSwitch: false,
        needSwitch: false,
        playing: false,
        busy: false,
        readOnly: false,
        battleReady: true,
        allowed: [],
        party,
      }),
    ).toBe("You can't switch out (trapped or locked in).");

    expect(
      switchDisabledHint({
        canSwitch: false,
        needSwitch: false,
        playing: false,
        busy: false,
        readOnly: false,
        battleReady: true,
        allowed: [],
        party: [
          { fainted: false, active: true },
          { fainted: true, active: false },
        ],
      }),
    ).toBe('No healthy Pokémon left to switch in.');
  });
});
