import type { MessageEvent } from '@encore/game-summit';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sfx = vi.hoisted(() => ({ playBattleSfx: vi.fn(), unlockGameSfx: vi.fn() }));
const kit = vi.hoisted(() => ({ vibrate: vi.fn() }));
vi.mock('../../lib/game-sfx.js', () => sfx);
vi.mock('@encore/ui-kit', () => kit);

const { battleCue } = await import('./battle-cues.js');
const { useBattleFeedback } = await import('./use-battle-feedback.js');

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const ev = (
  line: string,
  kind: MessageEvent['kind'] = 'msg',
  outcome?: 'won' | 'lost',
): MessageEvent => ({
  kind,
  text: 'x',
  line,
  snapshotDelta: outcome ? { outcome } : null,
});

describe('battleCue', () => {
  it('maps protocol lines to cues', () => {
    expect(battleCue(ev('|move|p1a: Gengar|Thunderbolt|p2a: Snorlax'))).toBe('move');
    expect(battleCue(ev('|-crit|p2a: Snorlax'))).toBe('crit');
    expect(battleCue(ev('|-supereffective|p2a: Lapras'))).toBe('super');
    expect(battleCue(ev('|-miss|p2a: Snorlax|p1a: Gengar'))).toBe('miss');
    expect(battleCue(ev('|faint|p1a: Gengar', 'faint'))).toBe('faint');
    expect(battleCue(ev('|faint|p2a: Snorlax', 'faint'))).toBe('ko');
    expect(battleCue(ev('|switch|p2a: Lapras|Lapras, L50|100/100', 'switch'))).toBe('switch');
    expect(battleCue(ev('|win|Player', 'end', 'won'))).toBe('win');
    expect(battleCue(ev('|win|Red', 'end', 'lost'))).toBe('loss');
    expect(battleCue(ev('|-weather|RainDance'))).toBeNull();
  });
});

function Probe(props: {
  current: MessageEvent | null;
  playing: boolean;
  sound: boolean;
  haptics: boolean;
}) {
  useBattleFeedback(props.current, props.playing, props);
  return null;
}

describe('useBattleFeedback', () => {
  let root: Root;
  let container: HTMLDivElement;
  beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.clearAllMocks();
  });

  it('plays the cue and vibrates for messages while playing', () => {
    const crit = ev('|-crit|p2a: Snorlax');
    act(() => root.render(<Probe current={crit} playing sound haptics />));
    expect(sfx.playBattleSfx).toHaveBeenCalledWith('crit', { enabled: true, volume: undefined });
    expect(kit.vibrate).toHaveBeenCalledWith(35, true);
  });

  it('stays quiet on restore and passes the prefs through', () => {
    act(() => root.render(<Probe current={ev('|-crit|p2a: X')} playing={false} sound haptics />));
    expect(sfx.playBattleSfx).not.toHaveBeenCalled();
    act(() =>
      root.render(
        <Probe current={ev('|move|p1a: X|Tackle')} playing sound={false} haptics={false} />,
      ),
    );
    expect(sfx.playBattleSfx).toHaveBeenCalledWith('move', { enabled: false });
    expect(kit.vibrate).not.toHaveBeenCalled();
  });
});
