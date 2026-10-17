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
  outcome?: 'won' | 'lost' | 'draw',
): MessageEvent => ({
  kind,
  text: 'x',
  line,
  snapshotDelta: outcome ? { outcome } : null,
});

describe('battleCue', () => {
  const move = ev('|move|p1a: Gengar|Thunderbolt|p2a: Snorlax');
  const superHit = ev('|-supereffective|p2a: Lapras');
  const crit = ev('|-crit|p2a: Snorlax');
  const damage = ev('|-damage|p2a: Snorlax|50/100');
  const miss = ev('|-miss|p2a: Snorlax|p1a: Gengar');

  it('maps protocol lines to cues', () => {
    expect(battleCue(move, [damage])).toBe('move');
    expect(battleCue(crit)).toBe('crit');
    expect(battleCue(superHit)).toBe('super');
    expect(battleCue(miss)).toBe('miss');
    expect(battleCue(ev('|faint|p1a: Gengar', 'faint'))).toBe('faint');
    expect(battleCue(ev('|faint|p2a: Snorlax', 'faint'))).toBe('ko');
    expect(battleCue(ev('|switch|p2a: Lapras|Lapras, L50|100/100', 'switch'))).toBe('switch');
    expect(battleCue(ev('|drag|p2a: Lapras|Lapras, L50|100/100', 'switch'))).toBe('switch');
    expect(battleCue(ev('|-weather|RainDance'))).toBeNull();
    expect(battleCue(ev('|move|p1a: X|Swords Dance|p1a: X'))).toBeNull();
  });

  it('plays one cue when a hit is both critical and super-effective', () => {
    expect(battleCue(move, [superHit, crit, damage])).toBeNull();
    expect(battleCue(superHit, [crit, damage])).toBeNull();
    expect(battleCue(crit, [damage])).toBe('crit');
  });

  it('plays super when that is the strongest hit, and miss instead of a hit', () => {
    expect(battleCue(move, [superHit, damage])).toBeNull();
    expect(battleCue(superHit, [damage])).toBe('super');
    expect(battleCue(move, [miss])).toBeNull();
    expect(battleCue(miss)).toBe('miss');
    expect(battleCue(damage)).toBeNull();
  });

  it('does not map a draw or the end line onto win or loss', () => {
    expect(battleCue(ev('|tie|', 'end', 'draw'))).toBeNull();
    expect(battleCue(ev('|win|Player', 'end', 'won'))).toBeNull();
    expect(battleCue(ev('|win|Red', 'end', 'lost'))).toBeNull();
  });
});

function Probe(props: {
  current: MessageEvent | null;
  pending?: MessageEvent[];
  playing: boolean;
  sound: boolean;
  haptics: boolean;
}) {
  useBattleFeedback(props.current, props.pending ?? [], props.playing, props);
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
        <Probe
          current={ev('|move|p1a: X|Tackle|p2a: Y')}
          pending={[ev('|-damage|p2a: Y|50/100')]}
          playing
          sound={false}
          haptics={false}
        />,
      ),
    );
    expect(sfx.playBattleSfx).toHaveBeenCalledWith('move', { enabled: false });
    expect(kit.vibrate).not.toHaveBeenCalled();
  });

  it('plays the critical cue once when super-effective follows in the same cluster', () => {
    const move = ev('|move|p1a: X|Tackle|p2a: Y');
    const superHit = ev('|-supereffective|p2a: Y');
    const crit = ev('|-crit|p2a: Y');
    act(() =>
      root.render(<Probe current={move} pending={[superHit, crit]} playing sound haptics />),
    );
    act(() => root.render(<Probe current={superHit} pending={[crit]} playing sound haptics />));
    act(() => root.render(<Probe current={crit} pending={[]} playing sound haptics />));
    expect(sfx.playBattleSfx).toHaveBeenCalledTimes(1);
    expect(sfx.playBattleSfx).toHaveBeenCalledWith('crit', { enabled: true, volume: undefined });
  });
});
