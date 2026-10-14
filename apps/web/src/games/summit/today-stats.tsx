import type { SummitDayStats } from '@encore/shared';
import { bucketLabel, dayWinRate, leadStats } from './leaderboard-helpers.js';

export function ScoreChart({ stats, label = 'today' }: { stats: SummitDayStats; label?: string }) {
  const max = Math.max(1, ...stats.scoreBuckets);
  const total = stats.scoreBuckets.reduce((sum, n) => sum + n, 0);
  return (
    <figure className="summit-lb-chart">
      <figcaption>
        Scores {label}: {total} battle{total === 1 ? '' : 's'}, {stats.wins} win
        {stats.wins === 1 ? '' : 's'}
      </figcaption>
      <ol className="summit-lb-chart__bars" aria-label="Battles per score range">
        {stats.scoreBuckets.map((n, i) => (
          <li key={i} aria-label={`${bucketLabel(i)}: ${n}`}>
            <span
              className={`summit-lb-chart__bar${i >= 10 ? ' summit-lb-chart__bar--win' : ''}`}
              style={{ height: `${Math.round((n / max) * 100)}%` }}
            />
          </li>
        ))}
      </ol>
      <div className="summit-lb-chart__axis" aria-hidden="true">
        <span>0</span>
        <span>500</span>
        <span>1000</span>
      </div>
    </figure>
  );
}

/**
 * Today's battle stats (S11, post-finish only: the API hides the day until
 * the caller's official battle is in): win rate, average turns, lead
 * popularity with per-lead win rate, and the score distribution.
 */
export function TodayStatsPanel({
  stats,
  nameOf,
}: {
  stats: SummitDayStats;
  nameOf: (setId: string) => string;
}) {
  if (!stats.available || stats.plays === 0) return null;
  const winRate = dayWinRate(stats);
  const leads = leadStats(stats, nameOf);
  return (
    <details className="summit-today">
      <summary className="encore-focus-ring">Today’s battle stats</summary>
      <dl className="summit-today__tiles">
        <div>
          <dt>Win rate</dt>
          <dd>{winRate === null ? '-' : `${winRate}%`}</dd>
        </div>
        <div>
          <dt>Average turns</dt>
          <dd>{stats.avgTurns ?? '-'}</dd>
        </div>
      </dl>
      {leads.length ? (
        <table className="summit-report__table summit-today__leads">
          <caption>Most picked leads</caption>
          <thead>
            <tr>
              <th scope="col">Lead</th>
              <th scope="col">Picked</th>
              <th scope="col">Won</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id}>
                <th scope="row">{lead.name}</th>
                <td>{lead.share}%</td>
                <td>{lead.winRate === null ? '-' : `${lead.winRate}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <ScoreChart stats={stats} />
    </details>
  );
}
