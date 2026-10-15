import type { Action } from '@encore/battle-engine';
import { decodeSummit, encodeSummit } from './encode.js';
import type { ContentRegistry } from './registry/content.js';
import { summitContent } from './registry/content.js';
import type { SummitOutcome, SummitPlayState, SummitPuzzle } from './types.js';

/**
 * Shareable replay links (section 9, #4): `/summit/replay/<token>` with no
 * server storage. The token is versioned base64url text:
 *
 *   `R1.<base64url(encoded puzzle)>.<lead><actions>.<final log hash>.<outcome>`
 *
 * One character per action (`a`-`d` moves 1-4, `A`-`F` switches to slots
 * 1-6). The viewer re-simulates the actions and checks the final log hash.
 */
export const REPLAY_LINK_VERSION = 'R1';
/** Keeps links inside common URL limits (chat apps, address bars). */
export const MAX_REPLAY_TOKEN_LENGTH = 2000;

export interface ReplayLink {
  puzzle: SummitPuzzle;
  /** Draft days: offer indices kept (one base36 digit each). */
  drafted?: number[];
  lead: number;
  actions: Action[];
  finalHash: number;
  outcome: Exclude<SummitOutcome, 'void'>;
}

const OUTCOME_CHAR = { won: 'w', lost: 'l', draw: 'd' } as const;
const CHAR_OUTCOME: Record<string, ReplayLink['outcome']> = { w: 'won', l: 'lost', d: 'draw' };

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

function actionChar(action: Action): string {
  if (action.type === 'move' && action.idx >= 0 && action.idx < 4) {
    return String.fromCharCode(97 + action.idx);
  }
  if (action.type === 'switch' && action.idx >= 0 && action.idx < 6) {
    return String.fromCharCode(65 + action.idx);
  }
  throw new Error('This action cannot be put in a replay link');
}

function charAction(char: string): Action {
  const code = char.charCodeAt(0);
  if (code >= 97 && code < 101) return { type: 'move', idx: code - 97 };
  if (code >= 65 && code < 71) return { type: 'switch', idx: code - 65 };
  throw new Error('Unknown action in replay link');
}

/** A link token for a finished (not voided) battle, or null if there is none or it is too long. */
export function encodeReplayLink(state: SummitPlayState): string | null {
  if (state.phase !== 'over' || !state.outcome || state.outcome === 'void') return null;
  // Gauntlets span several battles; a link holds one, so none is offered.
  if (state.cleared?.length || state.gauntlet) return null;
  const last = state.turns[state.turns.length - 1];
  if (!last) return null;
  try {
    const token = [
      REPLAY_LINK_VERSION,
      toBase64Url(encodeSummit(state.puzzle)),
      `${state.lead}${state.turns.map((t) => actionChar(t.action)).join('')}`,
      last.logHash.toString(36),
      OUTCOME_CHAR[state.outcome],
      ...(state.drafted ? [`d${state.drafted.map((i) => i.toString(36)).join('')}`] : []),
    ].join('.');
    return token.length <= MAX_REPLAY_TOKEN_LENGTH ? token : null;
  } catch {
    return null;
  }
}

export type ReplayLinkResult = { ok: true; link: ReplayLink } | { ok: false; error: string };

/** Strict decode: version, length, puzzle (against frozen content), actions and hash. */
export function decodeReplayLink(
  token: string,
  gameId: string,
  content: ContentRegistry = summitContent,
): ReplayLinkResult {
  const fail = (error: string): ReplayLinkResult => ({ ok: false, error });
  if (token.length > MAX_REPLAY_TOKEN_LENGTH) return fail('link too long');
  const parts = token.split('.');
  if ((parts.length !== 5 && parts.length !== 6) || parts[0] !== REPLAY_LINK_VERSION) {
    return fail('unsupported link');
  }
  const [, puzzlePart = '', journalPart = '', hashPart = '', outcomePart = '', draftPart] = parts;
  let puzzle: SummitPuzzle;
  try {
    puzzle = decodeSummit(content, fromBase64Url(puzzlePart), gameId);
  } catch {
    return fail('bad puzzle');
  }
  if (!/^[0-5][a-dA-F]{1,1000}$/.test(journalPart)) return fail('bad actions');
  let drafted: number[] | undefined;
  if (draftPart !== undefined) {
    if (!/^d[0-9b]{1,6}$/.test(draftPart)) return fail('bad draft');
    drafted = [...draftPart.slice(1)].map((c) => parseInt(c, 36));
    if (
      new Set(drafted).size !== drafted.length ||
      drafted.some((i) => i >= puzzle.teamSetIds.length)
    ) {
      return fail('bad draft');
    }
  }
  const lead = Number(journalPart[0]);
  if (lead >= (drafted?.length ?? puzzle.teamSetIds.length)) return fail('bad lead');
  const actions = [...journalPart.slice(1)].map(charAction);
  if (!/^[0-9a-z]{1,12}$/.test(hashPart)) return fail('bad hash');
  const finalHash = parseInt(hashPart, 36);
  if (!Number.isSafeInteger(finalHash)) return fail('bad hash');
  const outcome = CHAR_OUTCOME[outcomePart];
  if (!outcome) return fail('bad outcome');
  return {
    ok: true,
    link: { puzzle, ...(drafted ? { drafted } : {}), lead, actions, finalHash, outcome },
  };
}
