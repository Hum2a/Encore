/**
 * Challenge a friend (section 9, #23). Dependency-free so the
 * `/:game/challenge` redirect stays in the main bundle without Summit code.
 */

export interface SummitChallenge {
  /** The Battle Score to beat (0-1000). */
  beat: number;
  /** The challenger's name, if they gave one (trimmed, at most 24 characters). */
  from: string | null;
  /** The battle's date. */
  day: string;
}

/**
 * Challenge a friend (section 9, #23): a link to a battle's date with the
 * sender's score to beat. Same day: today's daily; later: that date in the
 * archive. Nothing is stored on a server.
 */
export function challengeLink(
  origin: string,
  gameId: string,
  day: string,
  score: number,
  from?: string | null,
): string {
  const params = new URLSearchParams({ beat: String(Math.round(score)), day });
  const name = from?.trim().slice(0, 24);
  if (name) params.set('from', name);
  return `${origin}/${gameId}/challenge?${params}`;
}

/** Parse `?beat=&day=&from=`; null when the link is not a valid challenge. */
export function parseChallenge(params: URLSearchParams): SummitChallenge | null {
  const beat = Number(params.get('beat'));
  const day = params.get('day') ?? '';
  if (!Number.isInteger(beat) || beat < 0 || beat > 1000) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const from = params.get('from')?.trim().slice(0, 24) || null;
  return { beat, from, day };
}

/** Where a challenge link should take the player today. */
export function challengeTarget(gameId: string, challenge: SummitChallenge, today: string): string {
  const qs = new URLSearchParams({ beat: String(challenge.beat), day: challenge.day });
  if (challenge.from) qs.set('from', challenge.from);
  if (challenge.day >= today) return `/${gameId}?${qs}`;
  return `/${gameId}/d/${challenge.day}?${qs}`;
}

/** The result line for a challenge. */
export function challengeVerdict(challenge: SummitChallenge, score: number): string {
  const who = challenge.from ? `${challenge.from}'s` : 'their';
  if (score > challenge.beat) return `You beat ${who} ${challenge.beat}!`;
  if (score === challenge.beat) return `You tied ${who} ${challenge.beat}.`;
  return `Not this time: ${who} ${challenge.beat} still stands.`;
}
