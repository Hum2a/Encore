import type { ParlancePlayState } from '@encore/game-parlance';

const DEFAULT_PAR = { easy: 6, medium: 9, hard: 12 } as const;
type Band = keyof typeof DEFAULT_PAR;
type ParFile = Partial<Record<Band, { par: number; stamp: string }>>;
function readParFile(): ParFile {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('encore:parlance-par') ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as ParFile) : {};
  } catch {
    return {};
  }
}
export function readParlancePar(band: Band): number {
  const saved = readParFile()[band]?.par;
  return typeof saved === 'number' && Number.isFinite(saved) && saved >= 1 && saved <= 20
    ? saved
    : DEFAULT_PAR[band];
}
export function commitParlancePar(state: ParlancePlayState, stamp: string): number {
  const band = state.puzzle.difficulty;
  const file = readParFile();
  const current = readParlancePar(band);
  if (state.status !== 'won' || file[band]?.stamp === stamp) return current;
  const par = Math.max(1, Math.round((current + state.guesses.length) / 2));
  try {
    localStorage.setItem(
      'encore:parlance-par',
      JSON.stringify({ ...file, [band]: { par, stamp } }),
    );
  } catch {
    /* Device storage may be unavailable. */
  }
  return par;
}
export function readParlanceRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem('encore:parlance-recent') ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 8)
      : [];
  } catch {
    return [];
  }
}
export function rememberParlanceGuess(id: string): string[] {
  const recent = [id, ...readParlanceRecent().filter((item) => item !== id)].slice(0, 8);
  try {
    sessionStorage.setItem('encore:parlance-recent', JSON.stringify(recent));
  } catch {
    /* Device storage may be unavailable. */
  }
  return recent;
}
