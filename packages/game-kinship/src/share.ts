import { getTaxon } from './taxonomy.js';
import type { GuessFeedback, KinshipPlayState, TaxonRank } from './types.js';

const RANK_DEPTH: Record<TaxonRank, number> = {
  kingdom: 1,
  phylum: 2,
  class: 3,
  order: 4,
  family: 5,
  genus: 6,
  species: 7,
};

// Saturated taxonomic spectrum from coldest (Kingdom) to bullseye (Species)
const RANK_COLOR_MAP: Record<TaxonRank, string> = {
  kingdom: '🟦',
  phylum: '🟪',
  class: '🟩',
  order: '🟨',
  family: '🟧',
  genus: '🟥',
  species: '🎯',
};

export function guessToShareEmoji(guess: GuessFeedback): string {
  if (guess.correct) {
    return '🎯';
  }
  const taxon = getTaxon(guess.sharedTaxonId);
  return RANK_COLOR_MAP[taxon.rank] ?? '🟦';
}

export const guessToShareRow = guessToShareEmoji;

export function kinshipShareGrid(state: KinshipPlayState): string {
  return state.guesses.map(guessToShareEmoji).join('');
}

export function kinshipScoreLabel(state: KinshipPlayState): string {
  const used = state.guesses.length;
  const max = state.puzzle.maxGuesses;
  return state.status === 'won' ? `${used}/${max}` : `X/${max}`;
}

export function kinshipShareText(state: KinshipPlayState, day: string): string | undefined {
  if (state.status === 'playing') return undefined;

  const scoreLabel = kinshipScoreLabel(state);
  const grid = kinshipShareGrid(state);

  let maxDepth = 0;
  let deepestRankName = 'None';
  for (const guess of state.guesses) {
    if (guess.correct) {
      maxDepth = 7;
      deepestRankName = 'Species';
      break;
    }
    const taxon = getTaxon(guess.sharedTaxonId);
    const depth = RANK_DEPTH[taxon.rank] ?? 1;
    if (depth > maxDepth) {
      maxDepth = depth;
      deepestRankName = taxon.rank.charAt(0).toUpperCase() + taxon.rank.slice(1);
    }
  }

  const depthLine =
    state.status === 'won'
      ? 'Cladistic depth: Species (7/7)'
      : state.guesses.length > 0
        ? `Deepest rank: ${deepestRankName} (${maxDepth}/7)${state.gaveUp ? ' · Gave up' : ''}`
        : null;

  const lines: string[] = [
    `Encore Kinship ${scoreLabel} 🧬`,
    `${day} · ${state.puzzle.difficulty} · Hints: ${state.hints.length}`,
  ];

  if (grid) {
    lines.push('', grid);
    if (depthLine) {
      lines.push('', depthLine);
    }
  } else {
    lines.push('', 'Gave up');
  }

  return lines.join('\n');
}
