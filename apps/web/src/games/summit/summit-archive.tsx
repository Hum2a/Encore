import { useEffect, useMemo, useState } from 'react';
import { isChallengeDay } from '@encore/game-summit/challenges';
import { Link } from 'react-router-dom';
import { BrandHomeLink } from '../../components/brand-home-link.js';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import { addUtcDays, listAllPlayStates, utcTodayIso } from '../../lib/play-state-db.js';
import { getProgressEpoch, subscribeProgressEpoch } from '../../lib/progress-sync.js';
import {
  monthGrid,
  shiftMonth,
  summitArchiveMarks,
  type DayMark,
  type DayStatus,
} from './archive-marks.js';
import { SummitSkinProvider } from './slots/index.js';

const SHORT: Record<DayStatus, string> = {
  won: 'W',
  lost: 'L',
  draw: 'D',
  void: '-',
  unfinished: '...',
};

const SPOKEN: Record<DayStatus, string> = {
  won: 'won',
  lost: 'lost',
  draw: 'draw',
  void: 'voided',
  unfinished: 'unfinished, resume',
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function monthLabel(month: string): string {
  return new Date(`${month}-01T12:00:00Z`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function dayLabel(date: string, mark: DayMark | undefined): string {
  if (!mark) return `${date}, not played`;
  const kind = mark.official ? 'daily' : 'archive replay';
  return `${date}, ${SPOKEN[mark.status]}${mark.forfeited ? ' (gave up)' : ''}, ${kind}`;
}

/**
 * Summit's archive: a month calendar of past days (today is excluded, so the
 * official battle can't be scouted), marked from this device's saves. Days
 * with an unfinished battle link straight back into it.
 */
export function SummitArchive({ game }: { game: string }) {
  const { prefs } = useSummitPrefs();
  const today = utcTodayIso();
  const yesterday = addUtcDays(today, -1);
  const [month, setMonth] = useState(yesterday.slice(0, 7));
  const [marks, setMarks] = useState<Map<string, DayMark>>(new Map());
  const [epoch, setEpoch] = useState(getProgressEpoch);

  useEffect(() => subscribeProgressEpoch(() => setEpoch(getProgressEpoch())), []);
  useEffect(() => {
    let cancelled = false;
    listAllPlayStates()
      .then((rows) => {
        if (!cancelled) setMarks(summitArchiveMarks(game, rows, prefs.tier));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [game, epoch, prefs.tier]);

  const weeks = useMemo(() => monthGrid(month), [month]);
  const unfinished = [...marks.entries()]
    .filter(([date, mark]) => mark.status === 'unfinished' && date <= yesterday)
    .map(([date]) => date)
    .sort();
  const latestMonth = yesterday.slice(0, 7);

  return (
    <SummitSkinProvider skinId={prefs.skin}>
      <main className="summit-archive">
        <header className="summit-archive__header">
          <BrandHomeLink className="play-nav__home encore-focus-ring" />
          <h1 className="summit-archive__title">Summit archive</h1>
          <p className="summit-archive__lede">
            Replay any past day. Archive battles never change your streak, and today joins the
            archive after 00:00 UTC.
          </p>
          <nav className="summit-hub__links" aria-label="Summit">
            <Link className="summit-button summit-button--quiet encore-focus-ring" to={`/${game}`}>
              Today
            </Link>
            <Link
              className="summit-button summit-button--quiet encore-focus-ring"
              to={`/${game}/practice`}
            >
              Practice
            </Link>
          </nav>
        </header>

        {unfinished.length > 0 ? (
          <section className="summit-notice" aria-labelledby="summit-archive-resume">
            <h2 id="summit-archive-resume" className="summit-archive__subtitle">
              Unfinished battles
            </h2>
            <ul className="summit-archive__resume">
              {unfinished.map((date) => (
                <li key={date}>
                  <Link className="summit-button encore-focus-ring" to={`/${game}/d/${date}`}>
                    Resume {date}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="summit-archive__calendar" aria-labelledby="summit-archive-month">
          <div className="summit-archive__monthbar">
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              aria-label="Previous month"
            >
              Prev
            </button>
            <h2 id="summit-archive-month" className="summit-archive__subtitle" aria-live="polite">
              {monthLabel(month)}
            </h2>
            <button
              type="button"
              className="summit-button summit-button--quiet encore-focus-ring"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              disabled={month >= latestMonth}
              aria-label="Next month"
            >
              Next
            </button>
          </div>
          <table className="summit-archive__grid">
            <thead>
              <tr>
                {WEEKDAYS.map((day) => (
                  <th key={day} scope="col">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week, w) => (
                <tr key={w}>
                  {week.map((date, d) => {
                    if (!date) return <td key={d} />;
                    const mark = marks.get(date);
                    const day = Number(date.slice(8));
                    // Future days, and days a weekly challenge did not run.
                    if (date > yesterday || !isChallengeDay(game, date)) {
                      return (
                        <td key={date}>
                          <span className="summit-archive__day summit-archive__day--locked">
                            {day}
                          </span>
                        </td>
                      );
                    }
                    return (
                      <td key={date}>
                        <Link
                          to={`/${game}/d/${date}`}
                          className={`summit-archive__day encore-focus-ring${mark ? ` summit-archive__day--${mark.status}` : ''}`}
                          aria-label={dayLabel(date, mark)}
                        >
                          <span>{day}</span>
                          {mark ? (
                            <span className="summit-archive__mark" aria-hidden="true">
                              {SHORT[mark.status]}
                            </span>
                          ) : null}
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="summit-archive__legend">
            W won, L lost, D draw, - voided, ... unfinished. Marks come from this device (and your
            account when signed in).
          </p>
        </section>
      </main>
    </SummitSkinProvider>
  );
}
