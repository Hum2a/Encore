import type { HallOfFameEntry } from '@encore/game-summit';
import { latestChallenge, summitChallengeIds } from '@encore/game-summit/challenges';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { LuCrown, LuTrophy } from 'react-icons/lu';
import { Link } from 'react-router-dom';
import { listAllPlayStates } from '../../lib/play-state-db.js';
import {
  entryFlawless,
  entryTeam,
  hallOfFameFromPlayStates,
  hallOfFameShareText,
  hallOfFameStats,
  loadHallOfFame,
  mergeHallOfFame,
  trophyTier,
  type TrophyTier,
} from './hall-of-fame-store.js';
import { prefersReducedMotion } from './slots/motion.js';
import { SummitSkinProvider } from './slots/index.js';
import { useSkin } from './slots/registry.js';

function label(entry: HallOfFameEntry): string {
  if (entry.mode === 'practice') return 'Practice';
  return entry.mode === 'archive' ? `${entry.day} (archive)` : (entry.day ?? 'Daily');
}

const HOF_CONFETTI = ['#f4c44a', '#fff8dc', '#ffffff', '#9ad0ff', '#e8b86d', '#c9a227'];

/** Fresh-win ceremony keys that already fired confetti (survives parade remounts). */
const hofConfettiFired = new Set<string>();

/** @internal Vitest only */
export function resetHofConfettiForTests(): void {
  hofConfettiFired.clear();
}

/** @internal Vitest only */
export function hofConfettiKeysForTests(): readonly string[] {
  return [...hofConfettiFired];
}

/** Gold-and-star confetti from the ceremony panel (skipped under reduced motion). */
function fireHallOfFameConfetti(root: HTMLElement | null): void {
  if (!root || prefersReducedMotion()) return;
  void import('canvas-confetti').then(({ default: confetti }) => {
    const rect = root.getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / Math.max(1, window.innerWidth);
    const y = (rect.top + rect.height * 0.28) / Math.max(1, window.innerHeight);
    const base = {
      colors: HOF_CONFETTI,
      disableForReducedMotion: true,
      zIndex: 80,
    } as const;
    confetti({
      ...base,
      particleCount: 72,
      spread: 68,
      startVelocity: 26,
      gravity: 0.85,
      ticks: 220,
      origin: { x, y },
    });
    confetti({
      ...base,
      particleCount: 36,
      angle: 60,
      spread: 52,
      startVelocity: 32,
      origin: { x: Math.max(0.08, x - 0.18), y },
    });
    confetti({
      ...base,
      particleCount: 36,
      angle: 120,
      spread: 52,
      startVelocity: 32,
      origin: { x: Math.min(0.92, x + 0.18), y },
    });
  });
}

/**
 * The win moment on the result sheet: a Hall of Fame ceremony with the six
 * in a horizontal line (lead first). Static under prefers-reduced-motion or
 * with battle animations off.
 */
export function HallOfFameParade({
  team,
  animate,
  galleryTo,
  score,
  turns,
  left,
  teamSize,
  ceremonyKey,
}: {
  team: Array<{ species: string; lead: boolean }>;
  animate: boolean;
  /** Link to the personal Hall of Fame gallery. */
  galleryTo?: string | undefined;
  score?: number | undefined;
  turns?: number | undefined;
  left?: number | undefined;
  /** Party size for flawless (all six left). */
  teamSize?: number;
  /** When set with `animate`, confetti runs once per key for this page load. */
  ceremonyKey?: string;
}) {
  const { slots } = useSkin();
  const rootRef = useRef<HTMLDivElement>(null);
  const flawless =
    typeof left === 'number' && typeof teamSize === 'number' && teamSize > 0 && left === teamSize;

  useEffect(() => {
    if (!animate || !ceremonyKey || hofConfettiFired.has(ceremonyKey)) return;
    hofConfettiFired.add(ceremonyKey);
    fireHallOfFameConfetti(rootRef.current);
  }, [animate, ceremonyKey]);

  return (
    <div
      ref={rootRef}
      className={`summit-hof-parade${animate ? ' summit-hof-parade--animate' : ''}`}
    >
      <div className="summit-hof-parade__frame">
        <div className="summit-hof-parade__stars" aria-hidden="true" />
        <p className="summit-hof-parade__eyebrow">Champion recorded</p>
        <p className="summit-hof-parade__title">Hall of Fame</p>
        <p className="summit-hof-parade__sub">Your team takes its place among the champions.</p>
        {typeof score === 'number' ? (
          <dl className="summit-hof-parade__plaque" aria-label="This win">
            <div>
              <dt>Score</dt>
              <dd>{score}</dd>
            </div>
            {typeof turns === 'number' ? (
              <div>
                <dt>Turns</dt>
                <dd>{turns}</dd>
              </div>
            ) : null}
            {flawless ? (
              <div>
                <dt>Flawless</dt>
                <dd>Yes</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        <ol className="summit-hof-parade__line" aria-label="Entered the Hall of Fame" role="img">
          {team.map((mon, i) => (
            <li
              key={i}
              style={{ animationDelay: `${i * 110}ms` }}
              className={`summit-hof-parade__mon${mon.lead ? ' summit-hof-parade__mon--lead' : ''}`}
            >
              <span className="summit-hof-parade__lead" aria-hidden={!mon.lead || undefined}>
                {mon.lead ? 'Lead' : ''}
              </span>
              <span className="summit-hof-parade__sprite">
                <slots.Sprite species={mon.species} decorative eager />
              </span>
              <span className="summit-hof-parade__name">
                {mon.species}
                {mon.lead ? <span className="summit-visually-hidden"> (lead)</span> : null}
              </span>
            </li>
          ))}
        </ol>
        {galleryTo ? (
          <p className="summit-result__hof">
            <Link to={galleryTo} className="encore-focus-ring">
              See your Hall of Fame
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}

function trainerSprite(sprite: string) {
  return `/summit/sprites/trainers/${sprite}.png`;
}

function TrophyCard({
  entry,
  index,
  pageUrl,
  onCopied,
}: {
  entry: HallOfFameEntry;
  index: number;
  pageUrl: string;
  onCopied: (message: string) => void;
}) {
  const { slots } = useSkin();
  const team = entryTeam(entry);
  const info = latestChallenge(entry.challengeId);
  const tier = trophyTier(entry.score);
  const flawless = entryFlawless(entry);
  const share = () => {
    const text = hallOfFameShareText(entry, pageUrl);
    if (!text) return;
    void navigator.clipboard.writeText(text).then(
      () => onCopied('Trophy copied'),
      () => onCopied('Could not copy'),
    );
  };
  return (
    <li
      className={`summit-trophy summit-trophy--${tier}`}
      style={
        {
          '--summit-trophy-tint': info?.tint ?? '#fde2e1',
          animationDelay: `${Math.min(index, 8) * 70}ms`,
        } as CSSProperties
      }
    >
      <div className="summit-trophy__frame">
        <header className="summit-trophy__head">
          <div>
            <p className="summit-trophy__challenge">{info?.name ?? entry.challengeId}</p>
            <h2 className="summit-trophy__day">{label(entry)}</h2>
          </div>
          <div
            className="summit-trophy__medal"
            role="img"
            aria-label={`Battle Score ${entry.score}, ${tier}`}
          >
            <span className="summit-trophy__medal-score">{entry.score}</span>
            <span className="summit-trophy__medal-tier">{tier}</span>
          </div>
        </header>
        {team ? (
          <div className="summit-trophy__stage">
            <ul className="summit-trophy__team" aria-label="Team, lead first">
              {team.map((mon, i) => (
                <li key={i} className={mon.lead ? 'summit-trophy__lead' : undefined}>
                  {mon.lead ? (
                    <LuCrown className="summit-trophy__crown" aria-hidden="true" />
                  ) : null}
                  <slots.Sprite species={mon.species} decorative />
                  <span className="summit-trophy__name">
                    {mon.species}
                    {mon.lead ? <span className="summit-visually-hidden"> (lead)</span> : null}
                  </span>
                </li>
              ))}
            </ul>
            <div className="summit-trophy__pedestal" aria-hidden="true" />
          </div>
        ) : (
          <p>This team used content that is no longer available.</p>
        )}
        <footer className="summit-trophy__foot">
          <span className="summit-trophy__stat">
            <strong>{entry.turns}</strong> turns
          </span>
          <span className="summit-trophy__stat">
            <strong>{entry.left}</strong> left
          </span>
          {flawless ? <span className="summit-trophy__flag">Flawless</span> : null}
          {info?.trainer.sprite ? (
            <span className="summit-trophy__beaten">
              <img src={trainerSprite(info.trainer.sprite)} alt="" width={40} height={40} />
              beat {info.trainer.name}
            </span>
          ) : null}
          <button
            type="button"
            className="summit-button summit-button--quiet summit-trophy__share encore-focus-ring"
            onClick={share}
          >
            Copy trophy
          </button>
        </footer>
      </div>
    </li>
  );
}

type TierFilter = 'all' | TrophyTier;

function HallOfFameInner({ game }: { game: string }) {
  const [entries, setEntries] = useState<HallOfFameEntry[] | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [flawlessOnly, setFlawlessOnly] = useState(false);
  const [sort, setSort] = useState<'newest' | 'best'>('newest');
  const [trainerQuery, setTrainerQuery] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const pageUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/${game}/hall-of-fame`
      : `/${game}/hall-of-fame`;

  useEffect(() => {
    let cancelled = false;
    const local = loadHallOfFame();
    void listAllPlayStates()
      .then((rows) => hallOfFameFromPlayStates(rows, summitChallengeIds()))
      .catch(() => [])
      .then((history) => {
        if (!cancelled) setEntries(mergeHallOfFame(local, history));
      });
    return () => {
      cancelled = true;
    };
  }, [game]);

  const challengeIds = useMemo(
    () => [...new Set((entries ?? []).map((e) => e.challengeId))],
    [entries],
  );
  const shown = useMemo(() => {
    let list = (entries ?? []).filter((e) => filter === 'all' || e.challengeId === filter);
    if (tierFilter !== 'all') list = list.filter((e) => trophyTier(e.score) === tierFilter);
    if (flawlessOnly) list = list.filter(entryFlawless);
    const q = trainerQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((entry) => {
        const name = latestChallenge(entry.challengeId)?.trainer.name ?? '';
        return name.toLowerCase().includes(q);
      });
    }
    return sort === 'best' ? [...list].sort((a, b) => b.score - a.score) : list;
  }, [entries, filter, tierFilter, flawlessOnly, sort, trainerQuery]);
  const stats = hallOfFameStats(entries ?? []);

  return (
    <main className="summit summit-hof">
      <header className="summit-hof__hero">
        <div className="summit-hof__glow" aria-hidden="true" />
        <p className="summit-hof__eyebrow">
          <LuTrophy aria-hidden="true" /> Summit
        </p>
        <h1 className="summit-hof__title">Hall of Fame</h1>
        <p className="summit-hof__lede">
          Every team that reached the top, on this device or your account.
        </p>
        {entries && entries.length ? (
          <dl className="summit-hof__stats">
            <div>
              <dt>Wins</dt>
              <dd>{stats.wins}</dd>
            </div>
            <div>
              <dt>Best score</dt>
              <dd>{stats.bestScore}</dd>
            </div>
            <div>
              <dt>Fastest</dt>
              <dd>{stats.fastestTurns ?? '-'} turns</dd>
            </div>
            <div>
              <dt>Flawless</dt>
              <dd>{stats.flawless}</dd>
            </div>
          </dl>
        ) : null}
        <Link to={`/${game}`} className="summit-button summit-button--quiet encore-focus-ring">
          Back to today
        </Link>
      </header>
      {entries === null ? (
        <p role="status">Loading…</p>
      ) : entries.length === 0 ? (
        <div className="summit-hof__empty">
          <LuTrophy aria-hidden="true" />
          <p>Win a battle and your team will be honoured here.</p>
        </div>
      ) : (
        <>
          {copied ? (
            <p className="summit-notice" role="status">
              {copied}
            </p>
          ) : null}
          <label className="summit-hof__search">
            Trainer{' '}
            <input
              className="encore-focus-ring"
              type="search"
              value={trainerQuery}
              placeholder="Search by trainer name"
              onChange={(e) => setTrainerQuery(e.target.value)}
            />
          </label>
          <div className="summit-hof__controls">
            <div className="summit-hof__filters" role="group" aria-label="Show">
              {['all', ...challengeIds].map((id) => (
                <button
                  key={id}
                  type="button"
                  className="summit-hof__filter encore-focus-ring"
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                >
                  {id === 'all' ? 'All wins' : (latestChallenge(id)?.name ?? id)}
                </button>
              ))}
            </div>
            <div className="summit-hof__filters" role="group" aria-label="Tier">
              {(
                [
                  ['all', 'All tiers'],
                  ['gold', 'Gold'],
                  ['silver', 'Silver'],
                  ['bronze', 'Bronze'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="summit-hof__filter encore-focus-ring"
                  aria-pressed={tierFilter === id}
                  onClick={() => setTierFilter(id)}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                className="summit-hof__filter encore-focus-ring"
                aria-pressed={flawlessOnly}
                onClick={() => setFlawlessOnly((on) => !on)}
              >
                Flawless only
              </button>
            </div>
            <label className="summit-hof__sort">
              Sort{' '}
              <select
                className="encore-focus-ring"
                value={sort}
                onChange={(e) => setSort(e.target.value as 'newest' | 'best')}
              >
                <option value="newest">Newest</option>
                <option value="best">Best score</option>
              </select>
            </label>
          </div>
          <ol className="summit-hof__list">
            {shown.map((entry, index) => (
              <TrophyCard
                key={entry.id}
                entry={entry}
                index={index}
                pageUrl={pageUrl}
                onCopied={setCopied}
              />
            ))}
          </ol>
        </>
      )}
    </main>
  );
}

/** `/summit/hall-of-fame`: personal gallery of winning teams (local + synced history). */
export function SummitHallOfFame({ game }: { game: string }) {
  return (
    <SummitSkinProvider>
      <HallOfFameInner game={game} />
    </SummitSkinProvider>
  );
}
