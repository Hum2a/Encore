/** Plain-language effectiveness for the move info panel. */
export function effectivenessLabel(multiplier: number): string {
  if (multiplier === 0) return 'No effect';
  if (multiplier < 1) return 'Not very effective';
  if (multiplier > 1) return 'Super effective';
  return 'Normal damage';
}

export function effectivenessChipLabel(multiplier: number): string | null {
  if (multiplier === 0) return '0x';
  if (multiplier < 1) return '0.5x';
  if (multiplier > 1) return '2x';
  return null;
}

export function moveHasStab(moveType: string, userTypes: readonly string[]): boolean {
  return userTypes.some((type) => type === moveType);
}
