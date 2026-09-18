import type { GlyphMark } from './types.js';

/** Hard mode: reuse every revealed correct letter in place and every present letter. */
export function violatesHardMode(
  draft: string,
  guesses: readonly string[],
  boards: readonly { marks: readonly (readonly GlyphMark[])[]; solved: boolean }[],
): boolean {
  for (const board of boards) {
    if (board.solved) continue;
    const requiredPresent: Record<string, number> = {};
    const requiredCorrect: string[] = Array.from({ length: draft.length }, () => '');

    for (let r = 0; r < board.marks.length; r++) {
      const word = guesses[r];
      const row = board.marks[r];
      if (!word || !row) continue;
      const rowPresent: Record<string, number> = {};
      for (let i = 0; i < row.length; i++) {
        const mark = row[i]!;
        const ch = word[i]!;
        if (mark === 'correct') {
          requiredCorrect[i] = ch;
        } else if (mark === 'present') {
          rowPresent[ch] = (rowPresent[ch] ?? 0) + 1;
        }
      }
      for (const [ch, n] of Object.entries(rowPresent)) {
        requiredPresent[ch] = Math.max(requiredPresent[ch] ?? 0, n);
      }
    }

    for (let i = 0; i < requiredCorrect.length; i++) {
      const need = requiredCorrect[i];
      if (need && draft[i] !== need) return true;
    }

    const used: Record<string, number> = {};
    for (const ch of draft) {
      used[ch] = (used[ch] ?? 0) + 1;
    }
    for (const [ch, n] of Object.entries(requiredPresent)) {
      if ((used[ch] ?? 0) < n) return true;
    }
  }
  return false;
}
