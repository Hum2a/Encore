import { useEffect } from 'react';
import type { SummitPrefs } from '../lib/game-prefs.js';
import { releaseBattleMusic, syncBattleMusic, unlockGameSfx } from '../lib/game-sfx.js';

/**
 * Bundled battle loop. Starts only after a gesture, while music is enabled,
 * the battle is in progress, and the tab is visible. Hiding the tab or
 * leaving the battle pauses it. The loop offset is kept until unmount.
 */
export function useSummitBattleMusic(
  phase: string,
  prefs: Pick<SummitPrefs, 'music' | 'musicVolume'>,
): void {
  useEffect(() => {
    const sync = () => {
      syncBattleMusic({
        enabled: prefs.music,
        volume: prefs.musicVolume,
        active: phase === 'battle' && document.visibilityState === 'visible',
      });
    };
    sync();
    const unlock = () => {
      unlockGameSfx();
      sync();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [phase, prefs.music, prefs.musicVolume]);

  useEffect(() => () => releaseBattleMusic(), []);
}
