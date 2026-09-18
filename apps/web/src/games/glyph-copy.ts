export function glyphRejectCopy(reason: string | null | undefined, wordLength = 5): string {
  switch (reason) {
    case 'short':
      return `Need ${wordLength} letters`;
    case 'unknown':
      return 'Not in word list';
    case 'hard':
      return 'Hard mode: reuse revealed letters';
    default:
      return 'That guess was not accepted.';
  }
}
