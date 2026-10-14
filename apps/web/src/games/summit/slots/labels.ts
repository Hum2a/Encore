/** Plain-language effectiveness for the move info panel. */
export function effectivenessLabel(multiplier: number): string {
  if (multiplier === 0) return 'No effect';
  if (multiplier < 1) return 'Not very effective';
  if (multiplier > 1) return 'Super effective';
  return 'Normal damage';
}
