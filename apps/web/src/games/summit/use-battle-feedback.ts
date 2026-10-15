import type { MessageEvent } from '@encore/game-summit';
import { vibrate } from '@encore/ui-kit';
import { useEffect, useRef } from 'react';
import { playBattleSfx, unlockGameSfx } from '../../lib/game-sfx.js';
import { battleCue, CUE_HAPTICS } from './battle-cues.js';

/**
 * Sounds and haptics for the message on screen (Summit `sound` / `haptics`
 * prefs). Only while a batch is playing: restoring a save or skipping text
 * stays silent. `vibrate` also respects prefers-reduced-motion.
 */
export function useBattleFeedback(
  current: MessageEvent | null,
  playing: boolean,
  prefs: { sound: boolean; haptics: boolean; sfxVolume?: number },
): void {
  const last = useRef<MessageEvent | null>(null);

  useEffect(() => {
    if (!prefs.sound) return;
    // Browsers only start audio from a gesture.
    const unlock = () => unlockGameSfx();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [prefs.sound]);

  useEffect(() => {
    if (!current || current === last.current) return;
    last.current = current;
    if (!playing) return;
    const cue = battleCue(current);
    if (!cue) return;
    playBattleSfx(cue, { enabled: prefs.sound, volume: prefs.sfxVolume });
    const pattern = CUE_HAPTICS[cue];
    if (pattern !== undefined) vibrate(pattern, prefs.haptics);
  }, [current, playing, prefs.sound, prefs.haptics]);
}
