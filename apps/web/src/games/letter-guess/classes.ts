import type { GlyphMark, KeyboardKeyState } from '@encore/game-glyph';

/**
 * CSS class helpers for letter-guess chrome.
 * Class names stay `glyph-*` so existing `app.css` and e2e selectors keep working
 * for Glyph and future siblings (Scaffold, Constraint) until a careful rename.
 */

export type LetterGuessTileMark = GlyphMark | 'empty' | 'draft' | 'ghost';

export function letterGuessTileClass(
  mark: LetterGuessTileMark,
  assistive: boolean,
  flip: boolean,
): string {
  const base = `glyph-tile glyph-tile--${mark}`;
  const extra = [assistive ? 'glyph-tile--assistive' : '', flip ? 'glyph-tile--flip' : '']
    .filter(Boolean)
    .join(' ');
  return extra ? `${base} ${extra}` : base;
}

export function letterGuessKeyClass(mark: KeyboardKeyState | undefined, repeat = false): string {
  const parts = ['glyph-key encore-focus-ring'];
  if (mark) parts.push(`glyph-key--${mark}`);
  if (repeat) parts.push('glyph-key--repeat');
  return parts.join(' ');
}

export function letterGuessBoardClass(opts: { assistive?: boolean; shaking?: boolean }): string {
  const parts = ['glyph-board'];
  if (opts.assistive) parts.push('glyph-board--assistive');
  if (opts.shaking) parts.push('glyph-board--shake');
  return parts.join(' ');
}

export function letterGuessBoardsClass(boardCount: number, hasPin: boolean): string {
  return `glyph-boards glyph-boards--${boardCount}${hasPin ? ' glyph-boards--has-pin' : ''}`;
}

export function letterGuessGridClass(opts: {
  solved: boolean;
  cold: boolean;
  pinned: boolean;
  pinable: boolean;
}): string {
  return [
    'glyph-grid',
    opts.solved ? 'glyph-grid--solved' : '',
    opts.cold ? 'glyph-grid--cold' : '',
    opts.pinned ? 'glyph-grid--pinned' : '',
    opts.pinable ? 'glyph-grid--pinable' : '',
  ]
    .filter(Boolean)
    .join(' ');
}
