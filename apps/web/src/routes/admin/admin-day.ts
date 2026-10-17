/** Pure helpers for admin day-to-day QoL. No network. */

export function refreshAgeLabel(fetchedAtMs: number, nowMs: number): string {
  const sec = Math.max(0, Math.floor((nowMs - fetchedAtMs) / 1000));
  if (sec < 5) return 'Updated just now';
  if (sec < 60) return `Updated ${sec}s ago`;
  const min = Math.floor(sec / 60);
  return `Updated ${min}m ago`;
}

/** Line-count delta and the first line that differs from the saved pool source. */
export function sourceDiffSummary(previous: string, next: string): string {
  const prev = previous.split('\n');
  const curr = next.split('\n');
  const delta = curr.length - prev.length;
  const signed = `${delta > 0 ? '+' : ''}${delta}`;
  const n = Math.max(prev.length, curr.length);
  for (let i = 0; i < n; i++) {
    if ((prev[i] ?? '') !== (curr[i] ?? '')) {
      return `${signed} lines. First difference on line ${i + 1}.`;
    }
  }
  return 'Matches the saved source.';
}

export function playMatchesFilters(
  row: { game_id?: unknown; status?: unknown; date?: unknown; created_at?: unknown },
  filters: { game: string; day: string; outcome: string },
): boolean {
  const game = filters.game.trim().toLowerCase();
  if (
    game &&
    !String(row.game_id ?? '')
      .toLowerCase()
      .includes(game)
  )
    return false;
  const outcome = filters.outcome.trim().toLowerCase();
  if (outcome && String(row.status ?? '').toLowerCase() !== outcome) return false;
  if (filters.day) {
    const day = String(row.date ?? '').slice(0, 10);
    const created = String(row.created_at ?? '').slice(0, 10);
    if (day !== filters.day && created !== filters.day) return false;
  }
  return true;
}
