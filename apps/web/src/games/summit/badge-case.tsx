import { SUMMIT_BADGES, summitContent } from '@encore/game-summit';
import { summitChallengeIds } from '@encore/game-summit/challenges';
import { useEffect, useMemo, useState } from 'react';
import { listAllPlayStates } from '../../lib/play-state-db.js';
import { fetchSummitBadges } from '../../lib/leaderboard-api.js';
import { fetchStats } from '../../lib/stats.js';
import { nextBadgeProgressLine, nextUnearnedBadge } from './badge-progress.js';
import { loadLocalBadges, mergeBadges, type EarnedBadge } from './badges-store.js';
import { hallOfFameFromPlayStates, loadHallOfFame, mergeHallOfFame } from './hall-of-fame-store.js';

function trainersBeatenCount(entries: ReadonlyArray<{ challengeId: string }>): number {
  const won = new Set(entries.map((e) => e.challengeId));
  return new Set(
    summitContent
      .list('challenge')
      .filter((c) => won.has(c.id))
      .map((c) => c.trainer.id),
  ).size;
}

/**
 * The hub's badge case (S12): every badge, earned ones first with the date.
 * Signed-in players see their account badges (synced from their results);
 * guests see the ones earned on this device.
 */
export function BadgeCase() {
  const [earned, setEarned] = useState<EarnedBadge[]>(() => loadLocalBadges());
  const [winStreak, setWinStreak] = useState<number | undefined>(undefined);
  const [trainersBeaten, setTrainersBeaten] = useState<number | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void fetchSummitBadges()
      .then((res) => {
        if (cancelled) return;
        const server = res.badges.map((b) => ({ ...b, id: b.id as EarnedBadge['id'] }));
        setEarned(mergeBadges(loadLocalBadges(), server));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchStats('summit')
      .then((stats) => {
        if (!cancelled) setWinStreak(stats.currentStreak);
      })
      .catch(() => {
        if (!cancelled) setWinStreak(undefined);
      });
    void listAllPlayStates()
      .then((rows) => hallOfFameFromPlayStates(rows, summitChallengeIds()))
      .catch(() => [])
      .then((history) => {
        if (cancelled) return;
        const entries = mergeHallOfFame(loadHallOfFame(), history);
        setTrainersBeaten(trainersBeatenCount(entries));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const earnedSet = useMemo(() => new Set(earned.map((b) => b.id)), [earned]);
  const nextBadge = useMemo(() => nextUnearnedBadge(earnedSet), [earnedSet]);
  const nextProgress = nextBadge
    ? nextBadgeProgressLine(nextBadge, { winStreak, trainersBeaten })
    : null;

  const byId = new Map(earned.map((b) => [b.id, b]));
  const sorted = [...SUMMIT_BADGES].sort((a, b) => Number(byId.has(b.id)) - Number(byId.has(a.id)));
  return (
    <details className="summit-badges summit-collapse">
      <summary className="encore-focus-ring">
        Badges ({earned.length} of {SUMMIT_BADGES.length})
      </summary>
      {nextBadge ? (
        <p className="summit-badges__next" role="status">
          <strong>Next badge:</strong> {nextBadge.name}. {nextBadge.description}
          {nextProgress ? ` ${nextProgress}` : ''}
        </p>
      ) : (
        <p className="summit-badges__next" role="status">
          Every badge earned. Nice work.
        </p>
      )}
      <ul className="summit-badges__list">
        {sorted.map((badge) => {
          const got = byId.get(badge.id);
          return (
            <li
              key={badge.id}
              className={`summit-badge${got ? ' summit-badge--earned' : ''}`}
              aria-label={`${badge.name}: ${got ? 'earned' : 'not earned yet'}`}
            >
              <span className="summit-badge__mark" aria-hidden="true">
                {got ? '★' : '☆'}
              </span>
              <span className="summit-badge__name">{badge.name}</span>
              <span className="summit-badge__desc">
                {badge.description}
                {got ? ` Earned ${got.earnedAt.slice(0, 10)}.` : ''}
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
