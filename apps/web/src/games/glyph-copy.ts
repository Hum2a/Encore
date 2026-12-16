import type { HardModeViolation } from '@encore/game-glyph';

/** Specific hard-mode coaching for a known violation. */
export function glyphHardModeCoach(violation: HardModeViolation): string {
  if (violation.kind === 'correct') {
    return `Hard mode: keep ${violation.letter} in slot ${violation.slot}`;
  }
  return `Hard mode: reuse ${violation.letter}`;
}

export function glyphRejectCopy(
  reason: string | null | undefined,
  wordLength = 5,
  hardViolation: HardModeViolation | null = null,
): string {
  switch (reason) {
    case 'short':
      return `Need ${wordLength} letters`;
    case 'unknown':
      return 'Not in word list';
    case 'hard':
      return hardViolation
        ? glyphHardModeCoach(hardViolation)
        : 'Hard mode: reuse revealed letters';
    default:
      return 'That guess was not accepted.';
  }
}
