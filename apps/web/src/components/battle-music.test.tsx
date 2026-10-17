import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../lib/game-prefs.js', () => ({
  summitMusicVolume: () => 0.7,
  useSummitPrefs: () => ({ prefs: { musicVolume: 0.7 }, updatePrefs: vi.fn() }),
}));

const { BattleMusic } = await import('./battle-music.js');

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => vi.restoreAllMocks());

it('keeps the same audio element and track between battles and pauses outside Summit', async () => {
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:music');
      static revokeObjectURL = revoke;
    },
  );
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  function Navigation() {
    const navigate = useNavigate();
    return (
      <>
        <button onClick={() => navigate('/summit-blue/practice')}>Next battle</button>
        <button onClick={() => navigate('/')}>Home</button>
      </>
    );
  }
  try {
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={['/summit']}>
          <BattleMusic />
          <Navigation />
        </MemoryRouter>,
      ),
    );
    const input = host.querySelector('input')!;
    Object.defineProperty(input, 'files', {
      value: [new File(['music'], 'battle.mp3', { type: 'audio/mpeg' })],
    });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
    const audio = host.querySelector('audio')!;
    expect(audio.src).toBe('blob:music');
    expect(audio.loop).toBe(true);
    expect(audio.autoplay).toBe(false);
    await act(async () => host.querySelectorAll('button')[0]!.click());
    expect(host.querySelector('audio')).toBe(audio);
    expect(audio.src).toBe('blob:music');
    expect(pause).not.toHaveBeenCalled();
    await act(async () => host.querySelectorAll('button')[1]!.click());
    expect(pause).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
  expect(revoke).toHaveBeenCalledWith('blob:music');
});
