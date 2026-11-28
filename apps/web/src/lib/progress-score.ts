import { isGlyphGameId } from '@encore/game-glyph';

/** Client-side progressScore for play-state merge (higher = more progress). */

function rectArea(rect: { r0?: number; c0?: number; r1?: number; c1?: number }): number {
  if (
    typeof rect.r0 !== 'number' ||
    typeof rect.c0 !== 'number' ||
    typeof rect.r1 !== 'number' ||
    typeof rect.c1 !== 'number'
  ) {
    return 1;
  }
  return (rect.r1 - rect.r0 + 1) * (rect.c1 - rect.c0 + 1);
}

/**
 * Mirrors `summitProgressScore` in `@encore/game-summit` (a test keeps them
 * equal) so account sync never loads the Summit package: finished beats
 * started beats a lead pick, and a longer journal beats its prefix.
 */
export function summitProgressScoreLite(playState: unknown): number {
  if (!playState || typeof playState !== 'object') return 0;
  const s = playState as { phase?: unknown; outcome?: unknown; turns?: unknown };
  return (
    (s.outcome !== null && s.outcome !== undefined ? 1_000_000 : 0) +
    (typeof s.phase === 'string' && s.phase !== 'lead' ? 1_000 : 0) +
    (Array.isArray(s.turns) ? s.turns.length : 0)
  );
}

export function computePlayProgressScore(gameId: string, playState: unknown): number {
  if (!playState || typeof playState !== 'object') return 0;
  if (gameId === 'summit' || gameId.startsWith('summit-'))
    return summitProgressScoreLite(playState);
  const s = playState as Record<string, unknown>;
  if (gameId === 'kinship' || gameId === 'grove' || gameId === 'stack' || gameId === 'parlance') {
    return (
      (Array.isArray(s.guesses) ? s.guesses.length : 0) * 10 +
      (Array.isArray(s.hints) ? s.hints.length : 0) +
      (s.status === 'won' || s.status === 'lost' ? 1000 : 0)
    );
  }
  if (gameId === 'pokeguess') {
    return (Array.isArray(s.guesses) ? s.guesses.length : 0) * 10 + (s.won === true ? 1000 : 0);
  }

  if (gameId === 'stitch') {
    const path = s.path;
    return Array.isArray(path) ? path.length : 0;
  }

  if (gameId === 'weave') {
    const completed = s.completed;
    const active = s.activePath;
    let n = 0;
    if (Array.isArray(completed)) {
      for (const w of completed) {
        if (w && typeof w === 'object' && Array.isArray((w as { path?: unknown }).path)) {
          n += (w as { path: unknown[] }).path.length;
        } else {
          n += 1;
        }
      }
    }
    if (Array.isArray(active)) n += active.length;
    return n;
  }

  if (gameId === 'quilt') {
    const regions = s.regions;
    if (!Array.isArray(regions)) return 0;
    let cells = 0;
    for (const r of regions) {
      if (!r || typeof r !== 'object') continue;
      cells += rectArea(r as { r0?: number; c0?: number; r1?: number; c1?: number });
    }
    return cells;
  }

  if (isGlyphGameId(gameId)) {
    const guesses = s.guesses;
    const draft = typeof s.draft === 'string' ? s.draft.length : 0;
    return (Array.isArray(guesses) ? guesses.length : 0) * 10 + draft;
  }

  if (gameId === 'lattice') {
    const board = s.board;
    const notes = s.notes;
    let filled = 0;
    if (Array.isArray(board)) {
      for (const cell of board) {
        if (typeof cell === 'number' && cell > 0) filled += 1;
      }
    }
    let noteMarks = 0;
    if (Array.isArray(notes)) {
      for (const mask of notes) {
        if (typeof mask === 'number' && mask > 0) {
          // Popcount of note bitmask (digits 1–6 in low bits).
          let m = mask >>> 0;
          while (m) {
            noteMarks += m & 1;
            m >>>= 1;
          }
        }
      }
    }
    return filled * 10 + noteMarks;
  }

  if (gameId === 'polar' || gameId === 'crest') {
    const board = s.board;
    if (!Array.isArray(board)) return 0;
    let filled = 0;
    for (const cell of board) {
      if (typeof cell === 'number' && cell > 0) filled += 1;
    }
    return filled;
  }

  if (gameId === 'rung') {
    const words = s.words;
    if (!Array.isArray(words)) return 0;
    let n = 0;
    for (let i = 1; i < words.length - 1; i++) {
      if (typeof words[i] === 'string' && words[i].length > 0) n += words[i].length;
    }
    return n;
  }

  if (gameId === 'needle') {
    const eliminated = s.eliminated;
    const picked = s.picked;
    return (
      (Array.isArray(eliminated) ? eliminated.length : 0) + (typeof picked === 'number' ? 10 : 0)
    );
  }

  if (gameId === 'meld') {
    return typeof s.merges === 'number' ? s.merges : 0;
  }

  return 0;
}
