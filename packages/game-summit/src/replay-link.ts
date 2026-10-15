import type { Action } from '@encore/battle-engine';
import { decodeSummit, encodeSummit } from './encode.js';
import { gauntletShape } from './gauntlet.js';
import { toJournal, validateJournalShape, type SummitJournal } from './journal.js';
import type { ContentRegistry } from './registry/content.js';
import { summitContent } from './registry/content.js';
import type {
  ClearedBattle,
  SummitOutcome,
  SummitPlayState,
  SummitPuzzle,
} from './types.js';

/**
 * Shareable replay links (section 9, #4): `/summit/replay/<token>` with no
 * server storage. The token is versioned base64url text:
 *
 *   `R1.<base64url(encoded puzzle)>.<lead><actions>.<final log hash>.<outcome>`
 *
 * One character per action (`a`-`d` moves 1-4, `A`-`F` switches to slots
 * 1-6). The viewer re-simulates the actions and checks the final log hash.
 *
 * Long battles and gauntlets use a journal payload instead:
 *
 *   `J1.<base64url(JSON journal)>`
 *
 * Payloads are copied or downloaded when they exceed URL limits; a short
 * staged local token (`S1.<id>`) is handled by the web shell.
 */
export const REPLAY_LINK_VERSION = 'R1';
export const REPLAY_JOURNAL_VERSION = 'J1';
/** Keeps links inside common URL limits (chat apps, address bars). */
export const MAX_REPLAY_TOKEN_LENGTH = 2000;
/** Paste / download payloads (not URL path tokens). */
export const MAX_REPLAY_PAYLOAD_LENGTH = 100_000;

export interface ReplayLink {
  puzzle: SummitPuzzle;
  /** Draft days: offer indices kept (one base36 digit each). */
  drafted?: number[];
  lead: number;
  actions: Action[];
  /** Per-action log hashes when known (J1 journals); R1 only has finalHash. */
  hashes?: number[];
  finalHash: number;
  outcome: Exclude<SummitOutcome, 'void'>;
  /** Gauntlet battles already won (actions + hashes only; snapshots rebuilt). */
  cleared?: ClearedBattle[];
  gauntlet?: { battles: number; foes: number; revive?: number };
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

function finishedReplayState(state: SummitPlayState): boolean {
  return state.phase === 'over' && !!state.outcome && state.outcome !== 'void';
}

function isGauntletState(state: SummitPlayState): boolean {
  return Boolean(state.gauntlet || state.cleared?.length);
}

/** Build an R1 token with no length check. Null for unfinished, void, or gauntlets. */
export function encodeReplayToken(state: SummitPlayState): string | null {
  if (!finishedReplayState(state)) return null;
  if (isGauntletState(state)) return null;
  const outcome = state.outcome;
  if (!outcome || outcome === 'void') return null;
  const last = state.turns[state.turns.length - 1];
  if (!last) return null;
  try {
    return [
      REPLAY_LINK_VERSION,
      toBase64Url(encodeSummit(state.puzzle)),
      `${state.lead}${state.turns.map((t) => actionChar(t.action)).join('')}`,
      last.logHash.toString(36),
      OUTCOME_CHAR[outcome],
      ...(state.drafted ? [`d${state.drafted.map((i) => i.toString(36)).join('')}`] : []),
    ].join('.');
  } catch {
    return null;
  }
}

/** A URL-safe R1 token, or null if there is none or it is too long. */
export function encodeReplayLink(state: SummitPlayState): string | null {
  const token = encodeReplayToken(state);
  return token && token.length <= MAX_REPLAY_TOKEN_LENGTH ? token : null;
}

function journalForReplay(state: SummitPlayState): SummitJournal | null {
  if (!finishedReplayState(state)) return null;
  if (!state.turns.length && !state.cleared?.length) return null;
  const journal = toJournal(state);
  if (!journal.started || !journal.outcome || journal.outcome === 'void') return null;
  return journal;
}

/** J1 payload from a finished journal (gauntlets and long battles). */
export function encodeReplayJournalPayload(state: SummitPlayState): string | null {
  const journal = journalForReplay(state);
  if (!journal) return null;
  try {
    const token = `${REPLAY_JOURNAL_VERSION}.${toBase64Url(JSON.stringify(journal))}`;
    return token.length <= MAX_REPLAY_PAYLOAD_LENGTH ? token : null;
  } catch {
    return null;
  }
}

/**
 * Copyable / downloadable token for any finished battle: short R1 when it
 * fits a URL, otherwise J1 (long singles and every gauntlet). Null only when
 * the attempt cannot be shared.
 */
export function encodeReplayPayload(state: SummitPlayState): string | null {
  if (!finishedReplayState(state)) return null;
  const link = encodeReplayLink(state);
  if (link) return link;
  return encodeReplayJournalPayload(state);
}

export type ReplaySharePiece =
  | { kind: 'link'; token: string }
  | { kind: 'payload'; token: string };

export type ReplaySharePlan =
  | ReplaySharePiece
  | {
      kind: 'stages';
      /** Full gauntlet (or long single) as one pasteable token. */
      full: ReplaySharePiece;
      stages: Array<{ index: number; label: string; share: ReplaySharePiece }>;
    };

function pieceFromToken(token: string): ReplaySharePiece {
  return token.length <= MAX_REPLAY_TOKEN_LENGTH
    ? { kind: 'link', token }
    : { kind: 'payload', token };
}

/**
 * How the result sheet should share a finished battle. Prefer a short URL
 * link; fall back to a paste/download payload; gauntlets expose staged
 * per-battle payloads plus the full run.
 */
export function planReplayShare(state: SummitPlayState): ReplaySharePlan | null {
  if (!finishedReplayState(state)) return null;

  if (!isGauntletState(state)) {
    const link = encodeReplayLink(state);
    if (link) return { kind: 'link', token: link };
    const payload = encodeReplayPayload(state);
    return payload ? { kind: 'payload', token: payload } : null;
  }

  const fullToken = encodeReplayPayload(state);
  if (!fullToken) return null;
  const full = pieceFromToken(fullToken);

  const battles: ClearedBattle[] = [
    ...(state.cleared ?? []),
    { lead: state.lead, turns: state.turns },
  ];
  const stages: Array<{ index: number; label: string; share: ReplaySharePiece }> = [];
  for (let index = 0; index < battles.length; index++) {
    const battle = battles[index]!;
    const slice: SummitPlayState = {
      ...state,
      cleared: battles.slice(0, index),
      lead: battle.lead,
      turns: battle.turns,
      phase: 'over',
      outcome: index < battles.length - 1 ? 'won' : state.outcome,
      forfeited: index < battles.length - 1 ? false : state.forfeited,
      voidReason: null,
    };
    const token = encodeReplayPayload(slice);
    if (!token) continue;
    stages.push({
      index,
      label: `Battle ${index + 1}`,
      share: pieceFromToken(token),
    });
  }
  if (!stages.length) return full;
  return { kind: 'stages', full, stages };
}

export type ReplayLinkResult = { ok: true; link: ReplayLink } | { ok: false; error: string };

function clearedFromJournal(
  journal: SummitJournal,
): ClearedBattle[] | undefined {
  if (!journal.cleared?.length) return undefined;
  return journal.cleared.map((battle) => ({
    lead: battle.lead,
    turns: battle.actions.map((action, i) => ({
      action,
      logHash: battle.hashes[i]!,
      outcome: 'playing' as const,
      snapshot: {
        p: [],
        r: [],
        pa: 0,
        ra: 0,
        turn: i + 1,
        outcome: 'playing' as const,
        needSwitch: false,
        canSwitch: true,
        switches: [],
        moves: [],
      },
    })),
  }));
}

function decodeJournalPayload(
  body: string,
  gameId: string,
  content: ContentRegistry,
): ReplayLinkResult {
  const fail = (error: string): ReplayLinkResult => ({ ok: false, error });
  let journalValue: unknown;
  try {
    journalValue = JSON.parse(fromBase64Url(body));
  } catch {
    return fail('bad journal');
  }
  const check = validateJournalShape(journalValue);
  if (!check.ok) return fail(check.error);
  const journal = check.journal;
  if (!journal.started || !journal.outcome || journal.outcome === 'void') {
    return fail('bad outcome');
  }
  if (!journal.actions.length && !journal.cleared?.length) return fail('bad actions');
  let puzzle: SummitPuzzle;
  try {
    puzzle = decodeSummit(content, journal.puzzle, gameId);
  } catch {
    return fail('bad puzzle');
  }
  const lastHash =
    journal.hashes[journal.hashes.length - 1] ??
    journal.cleared?.at(-1)?.hashes.at(-1);
  if (lastHash === undefined) return fail('bad hash');
  const shape = gauntletShape(content, puzzle);
  const cleared = clearedFromJournal(journal);
  return {
    ok: true,
    link: {
      puzzle,
      ...(journal.draft ? { drafted: [...journal.draft] } : {}),
      lead: journal.lead,
      actions: [...journal.actions],
      ...(journal.hashes.length ? { hashes: [...journal.hashes] } : {}),
      finalHash: lastHash,
      outcome: journal.outcome,
      ...(cleared ? { cleared } : {}),
      ...(shape ? { gauntlet: shape } : {}),
    },
  };
}

function decodeR1(
  parts: string[],
  gameId: string,
  content: ContentRegistry,
): ReplayLinkResult {
  const fail = (error: string): ReplayLinkResult => ({ ok: false, error });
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

/**
 * Decode a share token. URL-path R1 tokens stay capped at
 * `MAX_REPLAY_TOKEN_LENGTH`; paste/download payloads may be longer (up to
 * `MAX_REPLAY_PAYLOAD_LENGTH`) and may use `J1`.
 */
export function decodeReplayLink(
  token: string,
  gameId: string,
  content: ContentRegistry = summitContent,
  options?: { allowPayload?: boolean },
): ReplayLinkResult {
  const fail = (error: string): ReplayLinkResult => ({ ok: false, error });
  const allowPayload = options?.allowPayload === true;
  const maxLen = allowPayload ? MAX_REPLAY_PAYLOAD_LENGTH : MAX_REPLAY_TOKEN_LENGTH;
  if (token.length > maxLen) return fail('link too long');

  if (token.startsWith(`${REPLAY_JOURNAL_VERSION}.`)) {
    if (!allowPayload && token.length > MAX_REPLAY_TOKEN_LENGTH) return fail('link too long');
    const body = token.slice(REPLAY_JOURNAL_VERSION.length + 1);
    if (!body) return fail('bad journal');
    return decodeJournalPayload(body, gameId, content);
  }

  if (allowPayload && token.startsWith(`${REPLAY_LINK_VERSION}.`) && token.length > MAX_REPLAY_TOKEN_LENGTH) {
    return decodeR1(token.split('.'), gameId, content);
  }

  if (!allowPayload && token.length > MAX_REPLAY_TOKEN_LENGTH) return fail('link too long');
  return decodeR1(token.split('.'), gameId, content);
}

function stubTurn(
  action: Action,
  logHash: number,
  turn: number,
): ClearedBattle['turns'][number] {
  return {
    action,
    logHash,
    outcome: 'playing',
    snapshot: {
      p: [],
      r: [],
      pa: 0,
      ra: 0,
      turn,
      outcome: 'playing',
      needSwitch: false,
      canSwitch: true,
      switches: [],
      moves: [],
    },
  };
}

/** Play state the replay viewer can re-simulate from a decoded link. */
export function playStateFromReplayLink(link: ReplayLink): SummitPlayState {
  return {
    puzzle: link.puzzle,
    phase: 'over',
    lead: link.lead,
    turns: link.actions.map((action, i) =>
      stubTurn(
        action,
        link.hashes?.[i] ?? (i === link.actions.length - 1 ? link.finalHash : -1),
        i + 1,
      ),
    ),
    outcome: link.outcome,
    forfeited: false,
    voidReason: null,
    ...(link.drafted ? { drafted: link.drafted, draftPick: link.drafted.length } : {}),
    ...(link.cleared ? { cleared: link.cleared } : {}),
    ...(link.gauntlet ? { gauntlet: link.gauntlet } : {}),
  };
}
