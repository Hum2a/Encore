import { isGlyphGameId } from '@encore/game-glyph';

export function summarizeDailyPuzzle(gameId: string, puzzle: unknown): string {
  if (!puzzle || typeof puzzle !== 'object') return 'Unavailable';
  const p = puzzle as Record<string, unknown>;
  if (isGlyphGameId(gameId) && Array.isArray(p.answers)) {
    return (p.answers as string[]).join(' ');
  }
  if (gameId === 'weave' && Array.isArray(p.words)) {
    return (p.words as string[]).join(', ');
  }
  if (gameId === 'stitch' && Array.isArray(p.waypoints)) {
    return `${Number(p.rows)}x${Number(p.cols)}, ${p.waypoints.length} clues`;
  }
  if (gameId === 'quilt' && Array.isArray(p.clues)) {
    return `${Number(p.rows)}x${Number(p.cols)}, ${p.clues.length} clues`;
  }
  if (gameId === 'lattice' && Array.isArray(p.givens)) {
    const n = (p.givens as number[]).filter((g) => g > 0).length;
    return `6x6, ${n} givens`;
  }
  return 'Generated';
}
