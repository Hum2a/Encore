import { latestChallenge } from '@encore/game-summit/challenges';
import { Link } from 'react-router-dom';
import { upcomingChallengeDays } from './rule-cards.js';

export interface SummitOffDayProps {
  gameId: string;
  date: string;
  today: string;
  reason: string;
}

/**
 * Off-day page: practice CTA + next official days (H09).
 */
export function SummitOffDay({ gameId, date, today, reason }: SummitOffDayProps) {
  const challenge = latestChallenge(gameId);
  const name = challenge?.trainer.name ?? 'This trainer';
  const nextDays = upcomingChallengeDays(gameId, date === today ? today : date, 3);
  const practiceToday = `/${gameId}/practice`;

  return (
    <div className="summit-rule-offday p-8 space-y-4 encore-enter--soft">
      <p className="summit-rule-offday__reason" role="alert">
        {reason}
      </p>
      <p className="summit-rule-offday__lede">
        Official battles for {name} only run on scheduled days. Practice is open every day with
        fresh seeds.
      </p>
      <p className="flex flex-wrap gap-3">
        <Link to={practiceToday} className="summit-button encore-focus-ring">
          Practice now
        </Link>
        <Link
          to={`/${gameId}/archive`}
          className="summit-button summit-button--quiet encore-focus-ring"
        >
          Archive
        </Link>
        <Link to="/" className="summit-button summit-button--quiet encore-focus-ring">
          Back home
        </Link>
      </p>
      {nextDays.length > 0 ? (
        <section className="summit-rule-offday__next" aria-labelledby="summit-offday-next">
          <h2 id="summit-offday-next" className="summit-section-title">
            Next official days
          </h2>
          <ol className="summit-rule-offday__dates">
            {nextDays.map((day) => (
              <li key={day}>
                <time dateTime={day}>{day}</time>
                <span className="summit-rule-offday__utc"> UTC</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
