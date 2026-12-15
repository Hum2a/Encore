import {
  sandboxProblem,
  summitContent,
  type ContentRegistry,
  type MessageEvent,
  type SandboxConfig,
} from '@encore/game-summit';
import { challengesOnDay, FLAGSHIP_CHALLENGE_ID } from '@encore/game-summit/challenges';
import type { BattleSfx } from '../../lib/game-sfx.js';
import { playBattleSfx } from '../../lib/game-sfx.js';
import type { SummitPrefs } from '../../lib/game-prefs.js';
import { prefersReducedMotion } from './slots/motion.js';

/** Z01: full line at once when the pref is on, turbo, or reduced motion. */
export function shouldInstantText(
  prefs: Pick<SummitPrefs, 'instantText' | 'textSpeed'>,
  reducedMotion = prefersReducedMotion(),
): boolean {
  return prefs.instantText || prefs.textSpeed === 'turbo' || reducedMotion;
}

/** Characters per second for the typewriter (Z01). */
export function typewriterCps(textSpeed: SummitPrefs['textSpeed']): number {
  if (textSpeed === 'turbo') return 0;
  if (textSpeed === 'fast') return 48;
  return 28;
}

const VISIBLE_KINDS = new Set(['msg', 'switch', 'faint', 'end']);

/** B10: compress a dense turn's visible lines into one status one-liner. */
export function denseTurnLine(
  events: ReadonlyArray<Pick<MessageEvent, 'kind' | 'text'>>,
  minVisible = 3,
): string | null {
  const visible = events.filter((e) => VISIBLE_KINDS.has(e.kind) && e.text.trim().length > 0);
  if (visible.length < minVisible) return null;
  const bits = visible.map((e) => {
    const t = e.text.replace(/\s+/g, ' ').trim();
    if (e.kind === 'faint') return 'faint';
    if (e.kind === 'switch') return 'switch';
    if (e.kind === 'end') return t.length > 28 ? `${t.slice(0, 25)}…` : t;
    const used = t.match(/^(.+?) used (.+?)!$/);
    if (used) return used[2]!;
    return t.length > 22 ? `${t.slice(0, 19)}…` : t;
  });
  return bits.join(' · ');
}

/** Z02: victory / defeat sting from existing synth cues, gated by sound pref. */
export function playOutcomeSting(
  outcome: 'won' | 'lost' | 'draw' | 'void',
  prefs: Pick<SummitPrefs, 'sound' | 'sfxVolume'>,
): BattleSfx | null {
  if (!prefs.sound) return null;
  if (outcome === 'void') return null;
  const cue: BattleSfx = outcome === 'won' ? 'win' : 'loss';
  playBattleSfx(cue, { enabled: true, volume: prefs.sfxVolume });
  return cue;
}

/** S07: only `ok` (server re-sim match) is a player-visible verified signal. */
export function isVerifiedSignal(status: string | null | undefined): boolean {
  return status === 'ok';
}

export type ShareBgId = 'paper' | 'ink' | 'stage';

export interface ShareExportOptions {
  background: ShareBgId;
  shiny: boolean;
  /** Optional skin id for tint; unused colours still fall back to paper. */
  skin: string;
}

export const SHARE_BG_DEFAULTS: ShareExportOptions = {
  background: 'paper',
  shiny: false,
  skin: 'encore',
};

/** R03: canvas fill colours for share export backgrounds. */
export function shareBackgroundFill(
  options: Pick<ShareExportOptions, 'background' | 'skin'>,
): string {
  if (options.background === 'ink') return '#0f1219';
  if (options.background === 'stage') {
    if (options.skin === 'gba-classic') return '#c6e0a8';
    if (options.skin === 'gen5-animated') return '#1d2533';
    return '#9db8d4';
  }
  return '#f4f6fb';
}

export function shareInkForBackground(background: ShareBgId): {
  ink: string;
  muted: string;
} {
  if (background === 'ink' || background === 'stage') {
    return { ink: '#f4f6fb', muted: '#c5ccd8' };
  }
  return { ink: '#0f1219', muted: '#5c6578' };
}

/** R04: challenge link preview text (editable beat score). */
export function challengeLinkPreview(
  origin: string,
  gameId: string,
  day: string,
  beat: number,
  from?: string | null,
): { url: string; blurb: string } {
  const score = Math.max(0, Math.min(1000, Math.round(beat)));
  const params = new URLSearchParams({ beat: String(score), day });
  const name = from?.trim().slice(0, 24);
  if (name) params.set('from', name);
  const url = `${origin}/${gameId}/challenge?${params}`;
  const who = name ? `${name}'s` : 'your';
  return {
    url,
    blurb: `Beat ${who} Battle Score of ${score} on ${day}.`,
  };
}

/** Clamp a challenge beat score for the editable field (R04). */
export function clampBeatScore(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(1000, Math.round(raw)));
}

export interface LiveChallengeCard {
  id: string;
  name: string;
  blurb: string;
}

/** R05: other live challenges for the post-win carousel. */
export function otherLiveChallenges(today: string, currentId: string): LiveChallengeCard[] {
  return challengesOnDay(today)
    .filter((c) => c.id !== currentId)
    .map((c) => ({ id: c.id, name: c.name, blurb: c.blurb }));
}

function challengeTrainerRef(challenge: {
  trainer: string | { id: string; version: number };
}): string {
  return typeof challenge.trainer === 'string'
    ? challenge.trainer
    : `${challenge.trainer.id}@${challenge.trainer.version}`;
}

/**
 * X06: sandbox config that fights today's live trainer with the builder team.
 * Always practice (sandbox challenge id); never official.
 */
export function sandboxVsTodayConfig(
  picks: Pick<SandboxConfig, 'pool' | 'setIds' | 'modifiers' | 'lead' | 'custom'> & {
    seed?: string;
  },
  today: string,
  content: ContentRegistry = summitContent,
):
  | { ok: true; config: SandboxConfig; trainerName: string; practiceOnly: true }
  | { ok: false; error: string } {
  const live = content.challengesOn(today);
  const challenge = live.find((c) => c.id === FLAGSHIP_CHALLENGE_ID) ?? live[0] ?? null;
  if (!challenge) return { ok: false, error: 'No live Summit challenge today.' };
  const trainer = challengeTrainerRef(challenge);
  const config: SandboxConfig = {
    pool: picks.pool,
    setIds: [...picks.setIds],
    trainer,
    modifiers: picks.modifiers.map((m) => ({ ...m })),
    lead: picks.lead,
    seed: picks.seed ?? `practice-vs-today:${today}`,
    ...(picks.custom?.length ? { custom: picks.custom } : {}),
  };
  const problem = sandboxProblem(config, content);
  if (problem) {
    return {
      ok: false,
      error: `Cannot fight today's trainer with this team (${problem}). Match the trainer's generation in the pool picker.`,
    };
  }
  try {
    const t = content.get('trainer', trainer);
    return { ok: true, config, trainerName: t.name, practiceOnly: true };
  } catch {
    return { ok: false, error: "Today's trainer is not available in the sandbox catalog." };
  }
}

/** Guard: sandbox vs-today path must stay practice-only (X06). */
export function isSandboxPracticePath(
  config: Pick<SandboxConfig, 'seed'> & { challengeId?: string },
): boolean {
  if (config.challengeId && config.challengeId !== 'summit-sandbox') return false;
  return true;
}
