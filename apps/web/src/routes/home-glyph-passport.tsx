import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  mergePassportClears,
  passportSnapshot,
  passportStampsFromPlayStates,
  type PassportSnapshot,
} from '../lib/glyph-passport.js';
import { listAllPlayStates, utcTodayIso } from '../lib/play-state-db.js';
import { consecutiveWeekStreak, LADDER_WEEKS_KEY, readJson } from '../lib/shell-day.js';
import { useProgressEpoch } from '../lib/use-progress-epoch.js';

/**
 * Compact Duo...Octo weekly passport above the Glyph home ladder (QoL M01).
 * Client-local: IndexedDB daily wins merged into `encore:glyph-passport`.
 */
export function GlyphPassportStrip() {
  const progressEpoch = useProgressEpoch();
  const [snap, setSnap] = useState<PassportSnapshot>(() => passportSnapshot(utcTodayIso()));
  const [weekStreak, setWeekStreak] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const today = utcTodayIso();
    listAllPlayStates()
      .then((rows) => {
        if (cancelled) return;
        const stamps = passportStampsFromPlayStates(rows, today);
        mergePassportClears(stamps, today);
        const next = passportSnapshot(today);
        setSnap(next);
        if (next.complete) {
          try {
            const weeks = readJson<string[]>(localStorage.getItem(LADDER_WEEKS_KEY), []);
            const merged = weeks.includes(next.weekStart) ? weeks : [...weeks, next.weekStart];
            localStorage.setItem(LADDER_WEEKS_KEY, JSON.stringify(merged));
            setWeekStreak(consecutiveWeekStreak(merged, next.weekStart));
          } catch {
            setWeekStreak(1);
          }
        } else {
          try {
            const weeks = readJson<string[]>(localStorage.getItem(LADDER_WEEKS_KEY), []);
            setWeekStreak(consecutiveWeekStreak(weeks, next.weekStart));
          } catch {
            setWeekStreak(0);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setSnap(passportSnapshot(today));
      });
    return () => {
      cancelled = true;
    };
  }, [progressEpoch]);

  const summary = snap.complete
    ? `Family passport complete - ${snap.clearedCount} of ${snap.total} this UTC week`
    : `Family passport - ${snap.clearedCount} of ${snap.total} cleared this UTC week`;

  return (
    <div className="home-glyph-passport" role="group" aria-label={summary}>
      <div className="home-glyph-passport__head">
        <span className="home-glyph-passport__title">Family passport</span>
        <span
          className={`home-mode-tile__badge${
            snap.complete ? ' home-mode-tile__badge--cleared' : ''
          }`}
        >
          {snap.clearedCount}/{snap.total}
        </span>
      </div>
      <p className="home-glyph-passport__hint">
        Daily clears · UTC week
        {weekStreak > 0 ? ` · ${weekStreak} week streak` : ''}
      </p>
      <ul className="home-glyph-passport__slots">
        {snap.slots.map((slot) => (
          <li key={slot.gameId}>
            <Link
              className={`home-glyph-passport__slot encore-focus-ring${
                slot.cleared ? ' home-glyph-passport__slot--cleared' : ''
              }`}
              to={`/${slot.gameId}`}
              aria-label={`${slot.shortName}, ${slot.cleared ? 'cleared this week' : 'open this week'}`}
            >
              {slot.shortName}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
