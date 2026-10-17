import { useEffect, useRef } from 'react';
import type { SummitPrefs } from '../../lib/game-prefs.js';
import { playOutcomeSting } from './delight-helpers.js';
import { outcomeStingDelayMs } from './qol-wave.js';

/**
 * One victory or defeat sting after the result line. Skipped when the board
 * mounts on a finished battle (restore or historical result).
 */
export function useOutcomeSting(options: {
  phase: string;
  outcome: 'won' | 'lost' | 'draw' | 'void' | null;
  resultOpen: boolean;
  prefs: Pick<SummitPrefs, 'sound' | 'sfxVolume'>;
  voiceLine: string;
  dedupeKey: string;
}): void {
  const lived = useRef(options.phase === 'battle');
  const stingKey = useRef<string | null>(null);
  const { phase, outcome, resultOpen, prefs, voiceLine, dedupeKey } = options;

  useEffect(() => {
    if (phase === 'battle') lived.current = true;
  }, [phase]);

  useEffect(() => {
    if (!lived.current || !resultOpen || phase !== 'over' || !outcome) return;
    if (stingKey.current === dedupeKey) return;
    stingKey.current = dedupeKey;
    const timer = window.setTimeout(
      () => playOutcomeSting(outcome, prefs),
      outcomeStingDelayMs(voiceLine),
    );
    return () => window.clearTimeout(timer);
  }, [dedupeKey, outcome, phase, prefs, resultOpen, voiceLine]);
}
