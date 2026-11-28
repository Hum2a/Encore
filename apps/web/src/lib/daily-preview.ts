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
  if ((gameId === 'polar' || gameId === 'crest') && Array.isArray(p.givens)) {
    const n = (p.givens as number[]).filter((g) => g > 0).length;
    return `${Number(p.size)}x${Number(p.size)}, ${n} givens`;
  }
  if (gameId === 'rung' && typeof p.start === 'string' && typeof p.end === 'string') {
    return `${p.start} to ${p.end}`;
  }
  if (gameId === 'needle' && Array.isArray(p.members)) {
    return (p.members as string[]).join(', ');
  }
  if (gameId === 'meld' && Array.isArray(p.cells)) {
    const tiles = (p.cells as unknown[]).filter((cell) => cell != null).length;
    return `${Number(p.size)}x${Number(p.size)}, ${tiles} tiles`;
  }
  return 'Generated';
}
