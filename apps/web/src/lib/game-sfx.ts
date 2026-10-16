import type { ZipTone } from './game-prefs.js';

export type SfxEvent = 'move' | 'illegal' | 'waypoint' | 'word' | 'solve' | 'undo' | 'hint';

export interface SfxOptions {
  enabled: boolean;
  volume: number;
  tone: ZipTone;
}

type Voice = Pick<ToneProfile, 'type' | 'attack' | 'decay'>;

type ToneProfile = {
  type: OscillatorType;
  attack: number;
  decay: number;
  freqs: Record<SfxEvent, number | number[]>;
};

const TONES: Record<ZipTone, ToneProfile> = {
  soft: {
    type: 'sine',
    attack: 0.01,
    decay: 0.18,
    freqs: {
      move: 420,
      illegal: 180,
      waypoint: 520,
      word: 560,
      solve: [523, 659, 784],
      undo: 360,
      hint: 480,
    },
  },
  bright: {
    type: 'triangle',
    attack: 0.005,
    decay: 0.14,
    freqs: {
      move: 660,
      illegal: 220,
      waypoint: 880,
      word: 920,
      solve: [587, 740, 880],
      undo: 494,
      hint: 740,
    },
  },
  arcade: {
    type: 'square',
    attack: 0.002,
    decay: 0.1,
    freqs: {
      move: 740,
      illegal: 140,
      waypoint: 988,
      word: 1100,
      solve: [523, 659, 784, 1046],
      undo: 392,
      hint: 880,
    },
  },
};

let ctx: AudioContext | null = null;
let unlocked = false;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

/** Call from a user gesture so browsers allow audio. */
export function unlockGameSfx(): void {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === 'suspended') {
    void audio.resume().then(() => {
      unlocked = true;
    });
  } else {
    unlocked = true;
  }
}

function beep(
  audio: AudioContext,
  freq: number,
  when: number,
  volume: number,
  profile: Voice,
): void {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = profile.type;
  osc.frequency.setValueAtTime(freq, when);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), when + profile.attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + profile.attack + profile.decay);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(when);
  osc.stop(when + profile.attack + profile.decay + 0.02);
}

export function playGameSfx(event: SfxEvent, options: SfxOptions): void {
  if (!options.enabled || options.volume <= 0) return;
  const audio = getCtx();
  if (!audio) return;
  if (!unlocked && audio.state === 'suspended') {
    void audio.resume().then(() => {
      unlocked = true;
      playGameSfx(event, options);
    });
    return;
  }
  const profile = TONES[options.tone];
  const freqs = profile.freqs[event];
  const vol = Math.min(1, Math.max(0, options.volume)) * 0.22;
  const now = audio.currentTime;
  if (Array.isArray(freqs)) {
    freqs.forEach((f, i) => beep(audio, f, now + i * 0.09, vol, profile));
  } else {
    beep(audio, freqs, now, vol, profile);
  }
}

// ---------------------------------------------------------------------------
// Summit (battle family): its own short synth cues, not the grid tones.

export type BattleSfx =
  'move' | 'crit' | 'super' | 'miss' | 'faint' | 'ko' | 'switch' | 'win' | 'loss';

const BATTLE_VOICE: Voice = { type: 'triangle', attack: 0.004, decay: 0.12 };

const BATTLE_FREQS: Record<BattleSfx, number[]> = {
  move: [330],
  crit: [880, 1175],
  super: [622, 830],
  miss: [262, 220],
  faint: [392, 294, 196],
  ko: [523, 784],
  switch: [440, 554],
  win: [523, 659, 784, 1046],
  loss: [330, 262, 196],
};

/** Summit's battle cues; gated by the Summit `sound` pref. */
export function playBattleSfx(
  cue: BattleSfx,
  options: { enabled: boolean; volume?: number | undefined },
): void {
  if (!options.enabled) return;
  const audio = getCtx();
  if (!audio) return;
  if (!unlocked && audio.state === 'suspended') {
    void audio.resume().then(() => {
      unlocked = true;
      playBattleSfx(cue, options);
    });
    return;
  }
  const vol = Math.min(1, Math.max(0, options.volume ?? 0.45)) * 0.2;
  const now = audio.currentTime;
  BATTLE_FREQS[cue].forEach((f, i) => beep(audio, f, now + i * 0.08, vol, BATTLE_VOICE));
}
