/**
 * Canonical seed for a daily puzzle.
 */
export function dailySeed(gameId: string, isoDate: string, difficulty: string): string {
  return `${gameId}:daily:${isoDate}:${difficulty}`;
}

/**
 * Canonical seed for practice mode.
 */
export function practiceSeed(gameId: string, token: string): string {
  return `${gameId}:practice:${token}`;
}

/**
 * Derive a retry seed when uniqueness generation must reseed.
 */
export function retrySeed(baseSeed: string, attempt: number): string {
  return `${baseSeed}:retry:${attempt}`;
}
