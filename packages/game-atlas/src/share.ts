import type { AtlasPlayState, GuessFeedback } from './types.js';

/** Cold → hot heat glyphs; bullseye for the answer. */
export function guessToShareEmoji(guess: GuessFeedback): string {
  if (guess.correct) return '🎯';
  const p = guess.proximity01;
  if (p >= 0.85) return '🟥';
  if (p >= 0.65) return '🟧';
  if (p >= 0.4) return '🟨';
  if (p >= 0.2) return '🟩';
  return '🟦';
}

export function atlasShareGrid(state: AtlasPlayState): string {
  return state.guesses.map(guessToShareEmoji).join('');
}

export function atlasScoreLabel(state: AtlasPlayState): string {
  const used = state.guesses.length;
  return state.status === 'won' ? `${used}` : 'X';
}

export function atlasShareText(
  state: AtlasPlayState,
  day: string,
  title = 'Atlas',
): string | undefined {
  if (state.status === 'playing') return undefined;

  const scoreLabel = atlasScoreLabel(state);
  const grid = atlasShareGrid(state);
  const closest = state.guesses
    .filter((g) => !g.correct)
    .reduce<number | null>(
      (best, g) => (best === null || g.distanceKm < best ? g.distanceKm : best),
      null,
    );

  const lines: string[] = [
    `Encore ${title} ${scoreLabel} 🌍`,
    `${day} · ${state.puzzle.difficulty}${state.hints.length ? ` · Hints: ${state.hints.length}` : ''}`,
  ];

  if (grid) {
    lines.push('', grid);
    if (state.status === 'won') {
      lines.push(
        '',
        `Found in ${state.guesses.length} guess${state.guesses.length === 1 ? '' : 'es'}`,
      );
    } else if (closest !== null) {
      lines.push('', `Closest: ${closest} km${state.gaveUp ? ' · Gave up' : ''}`);
    }
  } else {
    lines.push('', 'Gave up');
  }

  return lines.join('\n');
}
