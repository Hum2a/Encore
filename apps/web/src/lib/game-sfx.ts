import type { ZipTone } from './game-prefs.js';

export type SfxEvent = 'move' | 'illegal' | 'waypoint' | 'word' | 'solve' | 'undo' | 'hint';

export interface SfxOptions {
  enabled: boolean;
  volume: number;
  tone: ZipTone;
}

/** Licensed files in `apps/web/public/sounds/`. */
export type SoundCue =
  | 'battle-move'
  | 'battle-crit'
  | 'battle-super'
  | 'battle-miss'
  | 'battle-faint'
  | 'battle-ko'
  | 'battle-switch'
  | 'battle-win'
  | 'battle-loss'
  | 'grid-move'
  | 'grid-illegal'
  | 'grid-waypoint'
  | 'grid-word'
  | 'grid-solve'
  | 'grid-undo'
  | 'grid-hint'
  | 'summit-battle-loop';

export type BattleSfx =
  'move' | 'crit' | 'super' | 'miss' | 'faint' | 'ko' | 'switch' | 'win' | 'loss';

const GRID_CUES: Record<SfxEvent, SoundCue> = {
  move: 'grid-move',
  illegal: 'grid-illegal',
  waypoint: 'grid-waypoint',
  word: 'grid-word',
  solve: 'grid-solve',
  undo: 'grid-undo',
  hint: 'grid-hint',
};

const BATTLE_CUES: Record<BattleSfx, SoundCue> = {
  move: 'battle-move',
  crit: 'battle-crit',
  super: 'battle-super',
  miss: 'battle-miss',
  faint: 'battle-faint',
  ko: 'battle-ko',
  switch: 'battle-switch',
  win: 'battle-win',
  loss: 'battle-loss',
};

/** Grid cues stay softer than battle hits. */
const GRID_GAIN = 0.45;
const BATTLE_GAIN = 0.8;
/** Slider 1.0 stays near 15% so the loop remains quiet. */
const MUSIC_QUIET = 0.15;

/** Saved with grid prefs. Sample playback does not retune the sound pack. */
export const SOUND_PACK_TONE_NOTE =
  'Cues come from the Encore sound pack. Tone is saved and does not change these cues.';

let ctx: AudioContext | null = null;
let unlocked = false;
const buffers = new Map<SoundCue, AudioBuffer>();
const loading = new Map<SoundCue, Promise<AudioBuffer | null>>();
const activeCues = new Set<SoundCue>();

interface MusicRequest {
  enabled: boolean;
  volume: number;
  active: boolean;
}

const musicIdle: MusicRequest = { enabled: false, volume: 0, active: false };
let musicRequest: MusicRequest = { ...musicIdle };
let musicSource: AudioBufferSourceNode | null = null;
let musicGain: GainNode | null = null;
let musicStarting = false;
let musicOffset = 0;
let musicOffsetAtStart = 0;
let musicStartedAt = 0;
let musicToken = 0;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

function canPlay(audio: AudioContext): boolean {
  return unlocked && audio.state === 'running';
}

/** Call from a user gesture so browsers allow audio. */
export function unlockGameSfx(): void {
  const audio = getCtx();
  if (!audio) return;
  unlocked = true;
  if (audio.state === 'suspended') {
    void audio.resume().then(
      () => {
        void ensureMusic();
      },
      () => undefined,
    );
    return;
  }
  void ensureMusic();
}

async function loadBuffer(cue: SoundCue): Promise<AudioBuffer | null> {
  const cached = buffers.get(cue);
  if (cached) return cached;
  const pending = loading.get(cue);
  if (pending) return pending;
  const audio = getCtx();
  if (!audio) return null;
  const job = (async () => {
    try {
      const response = await fetch(`/sounds/${cue}.ogg`);
      if (!response.ok) return null;
      const data = await response.arrayBuffer();
      const buffer = await audio.decodeAudioData(data);
      buffers.set(cue, buffer);
      return buffer;
    } catch {
      return null;
    } finally {
      loading.delete(cue);
    }
  })();
  loading.set(cue, job);
  return job;
}

function playCue(cue: SoundCue, gain: number): void {
  if (gain <= 0) return;
  if (activeCues.has(cue)) return;
  const audio = getCtx();
  if (!audio || !canPlay(audio)) return;
  activeCues.add(cue);
  void loadBuffer(cue).then((buffer) => {
    if (!buffer) {
      activeCues.delete(cue);
      return;
    }
    const live = getCtx();
    if (!live || !canPlay(live)) {
      activeCues.delete(cue);
      return;
    }
    try {
      const source = live.createBufferSource();
      const node = live.createGain();
      source.buffer = buffer;
      node.gain.value = gain;
      source.connect(node);
      node.connect(live.destination);
      const release = () => {
        try {
          source.disconnect();
        } catch {
          // already disconnected
        }
        try {
          node.disconnect();
        } catch {
          // already disconnected
        }
        activeCues.delete(cue);
      };
      source.onended = release;
      source.start();
    } catch {
      activeCues.delete(cue);
    }
  });
}

export function playGameSfx(event: SfxEvent, options: SfxOptions): void {
  if (!options.enabled || options.volume <= 0) return;
  const volume = Math.min(1, Math.max(0, options.volume)) * GRID_GAIN;
  playCue(GRID_CUES[event], volume);
}

/** Summit's battle cues; gated by the Summit `sound` pref. */
export function playBattleSfx(
  cue: BattleSfx,
  options: { enabled: boolean; volume?: number | undefined },
): void {
  if (!options.enabled) return;
  const volume = Math.min(1, Math.max(0, options.volume ?? 0.45)) * BATTLE_GAIN;
  playCue(BATTLE_CUES[cue], volume);
}

function musicShouldPlay(): boolean {
  const audio = ctx;
  return Boolean(musicRequest.enabled && musicRequest.active && audio && canPlay(audio));
}

function musicGainValue(): number {
  return Math.min(1, Math.max(0, musicRequest.volume)) * MUSIC_QUIET;
}

function stopMusicSource(): void {
  musicToken += 1;
  musicStarting = false;
  const source = musicSource;
  const audio = ctx;
  if (!source || !audio) {
    musicSource = null;
    musicGain = null;
    return;
  }
  const duration = source.buffer?.duration ?? 0;
  const elapsed = Math.max(0, audio.currentTime - musicStartedAt);
  if (duration > 0) musicOffset = (musicOffsetAtStart + elapsed) % duration;
  musicSource = null;
  musicGain = null;
  try {
    source.stop();
  } catch {
    // already stopped
  }
  try {
    source.disconnect();
  } catch {
    // already disconnected
  }
}

async function ensureMusic(): Promise<void> {
  if (!musicShouldPlay()) {
    if (musicSource || musicStarting) stopMusicSource();
    return;
  }
  const audio = getCtx();
  if (!audio) return;
  if (musicGain) musicGain.gain.value = musicGainValue();
  if (musicSource || musicStarting) return;
  musicStarting = true;
  const token = musicToken;
  const buffer = await loadBuffer('summit-battle-loop');
  if (token !== musicToken || !musicShouldPlay() || musicSource || !buffer) {
    if (token === musicToken) musicStarting = false;
    return;
  }
  musicStarting = false;
  try {
    const source = audio.createBufferSource();
    const node = audio.createGain();
    source.buffer = buffer;
    source.loop = true;
    node.gain.value = musicGainValue();
    source.connect(node);
    node.connect(audio.destination);
    const offset = buffer.duration > 0 ? musicOffset % buffer.duration : 0;
    musicOffsetAtStart = offset;
    musicStartedAt = audio.currentTime;
    source.start(0, offset);
    musicSource = source;
    musicGain = node;
    source.onended = () => {
      try {
        source.disconnect();
      } catch {
        // already disconnected
      }
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
      if (musicSource === source) {
        musicSource = null;
        musicGain = null;
      }
    };
  } catch {
    // audio failure must not interrupt the battle
  }
}

/** Battle loop. `active` is false while the tab is hidden or the battle is not in progress. */
export function syncBattleMusic(request: MusicRequest): void {
  musicRequest = {
    enabled: request.enabled,
    volume: request.volume,
    active: request.active,
  };
  if (musicGain) musicGain.gain.value = musicGainValue();
  void ensureMusic();
}

/** Leave the battle: stop the loop and forget the offset. */
export function releaseBattleMusic(): void {
  musicRequest = { ...musicRequest, enabled: false, active: false };
  stopMusicSource();
  musicOffset = 0;
  musicOffsetAtStart = 0;
}

/** Test isolation for the module-level audio cache. */
export function resetGameSfxForTests(): void {
  stopMusicSource();
  musicRequest = { ...musicIdle };
  musicOffset = 0;
  musicOffsetAtStart = 0;
  unlocked = false;
  buffers.clear();
  loading.clear();
  activeCues.clear();
  try {
    void ctx?.close();
  } catch {
    // ignore
  }
  ctx = null;
}
