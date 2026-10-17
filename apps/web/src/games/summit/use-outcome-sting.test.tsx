import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOutcomeSting } from './use-outcome-sting.js';

const sting = vi.hoisted(() => ({ playOutcomeSting: vi.fn() }));
vi.mock('./delight-helpers.js', () => sting);
vi.mock('./qol-wave.js', () => ({ outcomeStingDelayMs: () => 0 }));

function Probe(props: { phase: string; open: boolean }) {
  useOutcomeSting({
    phase: props.phase,
    outcome: 'won',
    resultOpen: props.open,
    prefs: { sound: true, sfxVolume: 0.5 },
    voiceLine: 'You beat Red!',
    dedupeKey: 'battle:won',
  });
  return null;
}

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('useOutcomeSting', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('stays silent when a finished battle is restored', () => {
    act(() => root.render(<Probe phase="over" open />));
    act(() => vi.runAllTimers());
    expect(sting.playOutcomeSting).not.toHaveBeenCalled();
  });

  it('plays once after this visit leaves the battle', () => {
    act(() => root.render(<Probe phase="battle" open={false} />));
    act(() => root.render(<Probe phase="over" open />));
    act(() => vi.runAllTimers());
    expect(sting.playOutcomeSting).toHaveBeenCalledTimes(1);
    expect(sting.playOutcomeSting).toHaveBeenCalledWith('won', { sound: true, sfxVolume: 0.5 });
    act(() => root.render(<Probe phase="over" open />));
    act(() => vi.runAllTimers());
    expect(sting.playOutcomeSting).toHaveBeenCalledTimes(1);
  });
});
