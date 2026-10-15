import { battlePuzzle } from './draft.js';
import { puzzleContext } from './generate.js';
import { summitContent, type ContentRegistry } from './registry/content.js';
import { battleScore, resultFromState } from './score.js';
import type { SummitPlayState } from './types.js';

export type ShareVariant = 'won' | 'lost' | 'draw' | 'forfeit' | 'void';

export interface ShareOptions {
  /** Puzzle date (YYYY-MM-DD) or a label such as "Practice". */
  day: string;
  /** Link back to the challenge, e.g. https://encore.casa/summit. */
  url: string;
  content?: ContentRegistry;
}

const STANDING = '🟩';
const DOWN = '⬛';
/** The trainer's side: standing in red, knocked out in black. */
const FOE_STANDING = '🟥';

export function shareVariant(state: SummitPlayState): ShareVariant | null {
  if (state.phase !== 'over' || state.outcome === null) return null;
  if (state.outcome === 'void') return 'void';
  if (state.forfeited) return 'forfeit';
  return state.outcome;
}

/** Your six, in team order: standing or knocked out. No species, moves or items. */
export function shareSquares(state: SummitPlayState): string {
  const last = state.turns[state.turns.length - 1];
  const team = battlePuzzle(state).teamSetIds.length;
  return Array.from({ length: team }, (_, slot) =>
    last && last.snapshot.p[slot]?.fainted ? DOWN : STANDING,
  ).join('');
}

/** The trainer's team, in team order: standing or knocked out. */
export function foeSquares(state: SummitPlayState, teamSize: number): string {
  const last = state.turns[state.turns.length - 1];
  return Array.from({ length: teamSize }, (_, slot) =>
    last && last.snapshot.r[slot]?.fainted ? DOWN : FOE_STANDING,
  ).join('');
}

/**
 * Spoiler-free share text (own wording). It names the challenge and the
 * trainer but never a Pokémon, move, item or the lead.
 */
export function summitShareText(state: SummitPlayState, options: ShareOptions): string | undefined {
  const variant = shareVariant(state);
  if (!variant) return undefined;
  const content = options.content ?? summitContent;
  const { trainer, challenge } = puzzleContext(content, state.puzzle);
  const title = `Summit ${options.day} - ${challenge.name}`;
  // Player against trainer, one row each (names padded so the squares line up).
  const width = Math.max(3, trainer.name.length);
  const rows = [
    `${'You'.padEnd(width)}  ${shareSquares(state)}`,
    `${trainer.name.padEnd(width)}  ${foeSquares(state, trainer.team.length)}`,
  ];
  if (variant === 'void') {
    return [title, 'This battle was voided. No result was recorded.', options.url].join('\n');
  }
  const result = resultFromState(state)!;
  const { score } = battleScore(result);
  const turns = `${result.turns} turn${result.turns === 1 ? '' : 's'}`;
  const headline: Record<Exclude<ShareVariant, 'void'>, string> = {
    won: `Beat ${trainer.name} in ${turns} with ${result.left} left`,
    lost: `Lost to ${trainer.name} after ${turns}, ${result.redKos}/6 knocked out`,
    draw: `A draw on turn ${result.turns}: both teams fell`,
    forfeit: `Gave up on turn ${result.turns}, ${result.redKos}/6 knocked out`,
  };
  return [title, headline[variant], ...rows, `Battle Score ${score}`, options.url].join('\n');
}

export interface ShareCardMon {
  /** Species for the sprite, or null when the team stays hidden. */
  species: string | null;
  fainted: boolean;
}

export interface ShareCard {
  variant: ShareVariant;
  /** The trainer's side: always shown (their team is public). */
  foe: { name: string; sprite: string; team: ShareCardMon[] };
  title: string;
  headline: string;
  score: number | null;
  trainer: string;
  team: ShareCardMon[];
}

/**
 * The share image (S11) in words and slots; the web shell draws it on a
 * canvas. `revealTeam` is false for today's official battle so the card is
 * as spoiler-free as the text (tiles, no sprites); practice, archive and
 * closed days may show the six.
 */
export function summitShareCard(
  state: SummitPlayState,
  options: Omit<ShareOptions, 'url'> & { revealTeam: boolean },
): ShareCard | undefined {
  const text = summitShareText(state, { ...options, url: '' });
  const variant = shareVariant(state);
  if (!text || !variant) return undefined;
  const content = options.content ?? summitContent;
  const context = puzzleContext(content, battlePuzzle(state));
  const [title = '', headline = ''] = text.split('\n');
  const result = variant === 'void' ? null : resultFromState(state);
  const last = state.turns[state.turns.length - 1];
  return {
    variant,
    title,
    headline,
    score: result ? battleScore(result).score : null,
    trainer: context.trainer.name,
    foe: {
      name: context.trainer.name,
      sprite: context.trainer.sprite,
      team: context.trainer.team.map((set, slot) => ({
        species: set.species,
        fainted: Boolean(last?.snapshot.r[slot]?.fainted),
      })),
    },
    team: context.team.map((set, slot) => ({
      species: options.revealTeam ? set.species : null,
      fainted: Boolean(last?.snapshot.p[slot]?.fainted),
    })),
  };
}
