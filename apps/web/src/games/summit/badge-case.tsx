import { SUMMIT_BADGES } from '@encore/game-summit';
import { useEffect, useState } from 'react';
import { fetchSummitBadges } from '../../lib/leaderboard-api.js';
import { loadLocalBadges, mergeBadges, type EarnedBadge } from './badges-store.js';

/**
 * The hub's badge case (S12): every badge, earned ones first with the date.
 * Signed-in players see their account badges (synced from their results);
 * guests see the ones earned on this device.
 */
export function BadgeCase() {
  const [earned, setEarned] = useState<EarnedBadge[]>(() => loadLocalBadges());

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

  const byId = new Map(earned.map((b) => [b.id, b]));
  const sorted = [...SUMMIT_BADGES].sort((a, b) => Number(byId.has(b.id)) - Number(byId.has(a.id)));
  return (
    <section className="summit-badges" aria-labelledby="summit-badges-title">
      <h2 id="summit-badges-title" className="summit-section-title">
        Badges ({earned.length} of {SUMMIT_BADGES.length})
      </h2>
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
    </section>
  );
}
