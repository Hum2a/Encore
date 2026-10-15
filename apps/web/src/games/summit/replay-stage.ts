/**
 * Staged local Summit replays (G02): short `S1.<id>` tokens resolve to a
 * paste/download payload kept in localStorage on this device. Friends still
 * need the full payload (or a download); the short URL is for same-browser use.
 */

export const REPLAY_STAGE_VERSION = 'S1';
export const REPLAY_STAGE_PREFIX = 'encore:summit-replay:';
const MAX_STAGED = 24;
const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function isStagedReplayToken(token: string): boolean {
  return token.startsWith(`${REPLAY_STAGE_VERSION}.`) && token.length > 3;
}

export function stagedReplayId(token: string): string | null {
  if (!isStagedReplayToken(token)) return null;
  const id = token.slice(REPLAY_STAGE_VERSION.length + 1);
  return /^[a-z0-9]{6,16}$/.test(id) ? id : null;
}

function newId(): string {
  const bytes = new Uint8Array(10);
  globalThis.crypto.getRandomValues(bytes);
  let id = '';
  for (const b of bytes) id += ID_CHARS[b % ID_CHARS.length]!;
  return id;
}

function readIndex(): string[] {
  try {
    const raw = localStorage.getItem(`${REPLAY_STAGE_PREFIX}index`);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeIndex(ids: string[]): void {
  localStorage.setItem(`${REPLAY_STAGE_PREFIX}index`, JSON.stringify(ids.slice(-MAX_STAGED)));
}

/** Store a payload and return an `S1.<id>` token for a short local URL. */
export function stageReplayPayload(payload: string): string {
  const id = newId();
  const index = readIndex().filter((x) => x !== id);
  index.push(id);
  while (index.length > MAX_STAGED) {
    const drop = index.shift();
    if (drop) localStorage.removeItem(`${REPLAY_STAGE_PREFIX}${drop}`);
  }
  localStorage.setItem(`${REPLAY_STAGE_PREFIX}${id}`, payload);
  writeIndex(index);
  return `${REPLAY_STAGE_VERSION}.${id}`;
}

/** Resolve an `S1.<id>` token to the stored payload, or null if missing. */
export function loadStagedReplay(token: string): string | null {
  const id = stagedReplayId(token);
  if (!id) return null;
  try {
    return localStorage.getItem(`${REPLAY_STAGE_PREFIX}${id}`);
  } catch {
    return null;
  }
}

/** Trigger a file download of a replay payload for sharing offline. */
export function downloadReplayPayload(payload: string, filename = 'summit-replay.txt'): void {
  const blob = new Blob([payload], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Clipboard text for a long-battle / gauntlet payload share. */
export function replayPayloadShareText(gameId: string, payload: string, origin: string): string {
  return [
    'Summit replay code (too long for a chat link):',
    payload,
    '',
    `Paste it at ${origin}/${gameId}/replay/load`,
  ].join('\n');
}
